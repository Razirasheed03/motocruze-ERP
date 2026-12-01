import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import {
  Transaction,
  TransactionDocument,
  TransactionPaymentMethod,
  TransactionStatus,
  TransactionType,
} from './schemas/transaction.schema';
import {
  Account,
  AccountDocument,
} from '../accounts/schemas/account.schema';
import { Sale, SaleDocument, SaleStatus } from '../sales/schemas/sale.schema';
import {
  ProfitAllocation,
  ProfitAllocationDocument,
  ProfitAllocationStatus,
} from '../profit-allocations/schemas/profit-allocation.schema';
import { Expense, ExpenseDocument } from '../expenses/schemas/expense.schema';
import { BranchesService } from '../branches/branches.service';
import { UsersService } from '../users/users.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, AuditEntityType } from '../audit/schemas/audit-log.schema';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { ReverseTransactionDto } from './dto/reverse-transaction.dto';
import { QueryTransactionsDto } from './dto/query-transactions.dto';
import { RecordSalePaymentDto } from './dto/record-sale-payment.dto';
import { RecordPartnerSettlementDto } from './dto/record-partner-settlement.dto';
import { RecordPartnerReimbursementDto } from './dto/record-partner-reimbursement.dto';
import { RecordPartnerCapitalDto } from './dto/record-partner-capital.dto';
import { RecordCompanyFundDto } from './dto/record-company-fund.dto';
import { RecordInternalTransferDto } from './dto/record-transfer.dto';
import { validateObjectId } from '../common/utils/object-id.util';

@Injectable()
export class TransactionsService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Transaction.name)
    private readonly transactionModel: Model<TransactionDocument>,
    @InjectModel(Account.name)
    private readonly accountModel: Model<AccountDocument>,
    @InjectModel(Sale.name)
    private readonly saleModel: Model<SaleDocument>,
    @InjectModel(ProfitAllocation.name)
    private readonly allocationModel: Model<ProfitAllocationDocument>,
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
    private readonly branchesService: BranchesService,
    private readonly usersService: UsersService,
    private readonly auditService: AuditService,
  ) {}

  private isTransactionNotSupportedError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const err = error as { code?: number; message?: string };
    return (
      err.code === 20 ||
      Boolean(
        err.message?.includes(
          'Transaction numbers are only allowed on a replica set',
        ),
      )
    );
  }

  private generateTransactionNumber(): string {
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
    const randPart = Math.floor(1000 + Math.random() * 9000).toString();
    const millisPart = now.getMilliseconds().toString().padStart(3, '0');
    return `TXN-${datePart}-${randPart}${millisPart}`;
  }

  async recordSalePayment(
    dto: RecordSalePaymentDto,
    userId: Types.ObjectId,
  ) {
    const saleOid = validateObjectId(dto.saleId, 'saleId');
    const destOid = validateObjectId(
      dto.destinationAccountId,
      'destinationAccountId',
    );

    const [sale, account] = await Promise.all([
      this.saleModel.findById(saleOid).exec(),
      this.accountModel.findById(destOid).exec(),
    ]);

    if (!sale) throw new NotFoundException('Sale not found.');
    if (sale.status === SaleStatus.REVERSED) {
      throw new BadRequestException('Cannot record payment for a reversed sale.');
    }
    if (!account) throw new NotFoundException('Destination account not found.');
    if (!account.isActive) {
      throw new BadRequestException('Destination account is not active.');
    }

    // Calculate existing payments for this sale
    const existingPayments = await this.transactionModel
      .aggregate<{ total: number }>([
        {
          $match: {
            saleId: sale._id,
            type: TransactionType.CUSTOMER_SALE_PAYMENT,
            status: TransactionStatus.POSTED,
          },
        },
        { $group: { _id: null, total: { $sum: '$amountPaise' } } },
      ])
      .exec();

    const alreadyPaid = existingPayments[0]?.total ?? 0;
    const remainingDue = sale.salePrice - alreadyPaid;

    if (dto.amountPaise > remainingDue) {
      throw new BadRequestException(
        `Payment amount (₹${dto.amountPaise / 100}) exceeds remaining receivable of ₹${remainingDue / 100}.`,
      );
    }

    const txNumber = this.generateTransactionNumber();
    const tx = new this.transactionModel({
      transactionNumber: txNumber,
      type: TransactionType.CUSTOMER_SALE_PAYMENT,
      amountPaise: dto.amountPaise,
      transactionDate: new Date(dto.paymentDate),
      destinationAccountId: destOid,
      branchId: sale.branchId,
      saleId: sale._id,
      vehicleId: sale.vehicleId,
      paymentMethod:
        dto.paymentMethod ?? TransactionPaymentMethod.BANK_TRANSFER,
      referenceNumber: dto.referenceNumber?.trim() || undefined,
      description: `Customer sale payment for vehicle sale (${sale.buyerName})`,
      notes: dto.notes?.trim() || undefined,
      receiptUrl: dto.receiptUrl?.trim() || undefined,
      status: TransactionStatus.POSTED,
      createdBy: userId,
      updatedBy: userId,
    });

    const executeOperation = async (session?: ClientSession) => {
      await account.updateOne(
        { $inc: { currentBalance: dto.amountPaise }, $set: { updatedBy: userId } },
        { session },
      );
      try {
        await tx.save({ session });
      } catch (saveErr) {
        if (!session) {
          await account.updateOne({
            $inc: { currentBalance: -dto.amountPaise },
            $set: { updatedBy: userId },
          });
        }
        throw saveErr;
      }
    };

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await executeOperation(session);
      });
    } catch (err) {
      if (this.isTransactionNotSupportedError(err)) {
        await executeOperation();
      } else {
        throw err;
      }
    } finally {
      await session.endSession();
    }

    await this.auditService.log({
      entityType: AuditEntityType.TRANSACTION,
      entityId: tx._id as Types.ObjectId,
      action: AuditAction.CREATE,
      changes: {
        type: { from: null, to: tx.type },
        amountPaise: { from: null, to: tx.amountPaise },
        saleId: { from: null, to: sale._id.toString() },
      },
      performedBy: userId,
    });

    return this.findOne((tx._id as Types.ObjectId).toString());
  }

  async recordPartnerSettlement(
    dto: RecordPartnerSettlementDto,
    userId: Types.ObjectId,
  ) {
    const allocOid = validateObjectId(dto.allocationId, 'allocationId');
    const srcOid = validateObjectId(dto.sourceAccountId, 'sourceAccountId');

    const [allocation, account] = await Promise.all([
      this.allocationModel.findById(allocOid).exec(),
      this.accountModel.findById(srcOid).exec(),
    ]);

    if (!allocation) throw new NotFoundException('Profit allocation not found.');
    if (allocation.status === ProfitAllocationStatus.REVERSED) {
      throw new BadRequestException('Cannot settle a reversed profit allocation.');
    }
    if (!account) throw new NotFoundException('Source account not found.');
    if (!account.isActive) {
      throw new BadRequestException('Source account is not active.');
    }

    const remainingPayable =
      allocation.amountPaise - allocation.settledAmountPaise;
    if (dto.amountPaise > remainingPayable) {
      throw new BadRequestException(
        `Settlement amount (₹${dto.amountPaise / 100}) exceeds remaining payable allocation of ₹${remainingPayable / 100}.`,
      );
    }

    const txNumber = this.generateTransactionNumber();
    const tx = new this.transactionModel({
      transactionNumber: txNumber,
      type: TransactionType.PARTNER_PROFIT_SETTLEMENT,
      amountPaise: dto.amountPaise,
      transactionDate: new Date(dto.paymentDate),
      sourceAccountId: srcOid,
      branchId: allocation.branchId,
      partnerUserId: allocation.recipientUserId,
      allocationId: allocation._id,
      saleId: allocation.saleId,
      paymentMethod:
        dto.paymentMethod ?? TransactionPaymentMethod.BANK_TRANSFER,
      referenceNumber: dto.referenceNumber?.trim() || undefined,
      description: `Profit share payout to partner (${allocation.recipientType})`,
      notes: dto.notes?.trim() || undefined,
      receiptUrl: dto.receiptUrl?.trim() || undefined,
      status: TransactionStatus.POSTED,
      createdBy: userId,
      updatedBy: userId,
    });

    const nextSettled = allocation.settledAmountPaise + dto.amountPaise;
    const nextStatus =
      nextSettled === allocation.amountPaise
        ? ProfitAllocationStatus.SETTLED
        : ProfitAllocationStatus.PARTIALLY_SETTLED;

    const executeOperation = async (session?: ClientSession) => {
      const updatedAlloc = await this.allocationModel
        .findOneAndUpdate(
          {
            _id: allocation._id,
            status: { $ne: ProfitAllocationStatus.REVERSED },
            $expr: {
              $lte: [
                { $add: [{ $ifNull: ['$settledAmountPaise', 0] }, dto.amountPaise] },
                '$amountPaise',
              ],
            },
          },
          {
            $inc: { settledAmountPaise: dto.amountPaise },
            $set: { status: nextStatus },
          },
          { new: true, session },
        )
        .exec();

      if (!updatedAlloc) {
        throw new ConflictException(
          'Profit allocation was modified concurrently or amount exceeds remaining payable.',
        );
      }

      // Ensure status matches actual post-increment settledAmountPaise
      const exactStatus =
        updatedAlloc.settledAmountPaise >= updatedAlloc.amountPaise
          ? ProfitAllocationStatus.SETTLED
          : ProfitAllocationStatus.PARTIALLY_SETTLED;
      if (updatedAlloc.status !== exactStatus) {
        await this.allocationModel.updateOne(
          { _id: updatedAlloc._id },
          { $set: { status: exactStatus } },
          { session },
        );
      }

      await account.updateOne(
        { $inc: { currentBalance: -dto.amountPaise }, $set: { updatedBy: userId } },
        { session },
      );
      try {
        await tx.save({ session });
      } catch (saveErr) {
        if (!session) {
          await account.updateOne({
            $inc: { currentBalance: dto.amountPaise },
            $set: { updatedBy: userId },
          });
          await this.allocationModel.updateOne(
            { _id: allocation._id },
            {
              $inc: { settledAmountPaise: -dto.amountPaise },
              $set: { status: allocation.status },
            },
          );
        }
        throw saveErr;
      }
    };

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await executeOperation(session);
      });
    } catch (err) {
      if (this.isTransactionNotSupportedError(err)) {
        await executeOperation();
      } else {
        throw err;
      }
    } finally {
      await session.endSession();
    }

    await this.auditService.log({
      entityType: AuditEntityType.TRANSACTION,
      entityId: tx._id as Types.ObjectId,
      action: AuditAction.CREATE,
      changes: {
        type: { from: null, to: tx.type },
        amountPaise: { from: null, to: tx.amountPaise },
        allocationId: { from: null, to: allocation._id.toString() },
      },
      performedBy: userId,
    });

    return this.findOne((tx._id as Types.ObjectId).toString());
  }

  async recordPartnerReimbursement(
    dto: RecordPartnerReimbursementDto,
    userId: Types.ObjectId,
  ) {
    const partnerOid = validateObjectId(dto.partnerUserId, 'partnerUserId');
    const branchOid = validateObjectId(dto.branchId, 'branchId');
    const srcOid = validateObjectId(dto.sourceAccountId, 'sourceAccountId');

    const [partner, branch, account] = await Promise.all([
      this.usersService.findById(dto.partnerUserId),
      this.branchesService.findById(dto.branchId),
      this.accountModel.findById(srcOid).exec(),
    ]);

    if (!partner) throw new NotFoundException('Partner not found.');
    if (!branch || !branch.isActive) {
      throw new BadRequestException('Selected branch does not exist.');
    }
    if (!account) throw new NotFoundException('Source account not found.');
    if (!account.isActive) {
      throw new BadRequestException('Source account is not active.');
    }

    // Calculate total expenses paid by this partner
    const [expensesAgg, reimbursementsAgg] = await Promise.all([
      this.expenseModel
        .aggregate<{ total: number }>([
          { $match: { paidBy: partnerOid } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ])
        .exec(),
      this.transactionModel
        .aggregate<{ total: number }>([
          {
            $match: {
              partnerUserId: partnerOid,
              type: TransactionType.PARTNER_REIMBURSEMENT,
              status: TransactionStatus.POSTED,
            },
          },
          { $group: { _id: null, total: { $sum: '$amountPaise' } } },
        ])
        .exec(),
    ]);

    const totalExpensesPaidByPartner = expensesAgg[0]?.total ?? 0;
    const totalReimbursedSoFar = reimbursementsAgg[0]?.total ?? 0;
    const outstandingReimbursement =
      totalExpensesPaidByPartner - totalReimbursedSoFar;

    if (dto.amountPaise > outstandingReimbursement) {
      throw new BadRequestException(
        `Reimbursement amount (₹${dto.amountPaise / 100}) exceeds outstanding payable reimbursement of ₹${outstandingReimbursement / 100}.`,
      );
    }

    const txNumber = this.generateTransactionNumber();
    const tx = new this.transactionModel({
      transactionNumber: txNumber,
      type: TransactionType.PARTNER_REIMBURSEMENT,
      amountPaise: dto.amountPaise,
      transactionDate: new Date(dto.paymentDate),
      sourceAccountId: srcOid,
      branchId: branchOid,
      partnerUserId: partnerOid,
      paymentMethod:
        dto.paymentMethod ?? TransactionPaymentMethod.BANK_TRANSFER,
      referenceNumber: dto.referenceNumber?.trim() || undefined,
      description: `Expense reimbursement paid to partner (${partner.name})`,
      notes: dto.notes?.trim() || undefined,
      receiptUrl: dto.receiptUrl?.trim() || undefined,
      status: TransactionStatus.POSTED,
      createdBy: userId,
      updatedBy: userId,
    });

    const executeOperation = async (session?: ClientSession) => {
      await account.updateOne(
        { $inc: { currentBalance: -dto.amountPaise }, $set: { updatedBy: userId } },
        { session },
      );
      await tx.save({ session });
    };

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await executeOperation(session);
      });
    } catch (err) {
      if (this.isTransactionNotSupportedError(err)) {
        await executeOperation();
      } else {
        throw err;
      }
    } finally {
      await session.endSession();
    }

    await this.auditService.log({
      entityType: AuditEntityType.TRANSACTION,
      entityId: tx._id as Types.ObjectId,
      action: AuditAction.CREATE,
      changes: {
        type: { from: null, to: tx.type },
        amountPaise: { from: null, to: tx.amountPaise },
        partnerUserId: { from: null, to: partnerOid.toString() },
      },
      performedBy: userId,
    });

    return this.findOne((tx._id as Types.ObjectId).toString());
  }

  async recordPartnerCapital(
    type: TransactionType.PARTNER_CAPITAL_CONTRIBUTION | TransactionType.PARTNER_WITHDRAWAL,
    dto: RecordPartnerCapitalDto,
    userId: Types.ObjectId,
  ) {
    const partnerOid = validateObjectId(dto.partnerUserId, 'partnerUserId');
    const branchOid = validateObjectId(dto.branchId, 'branchId');
    const accountOid = validateObjectId(dto.accountId, 'accountId');

    const [partner, branch, account] = await Promise.all([
      this.usersService.findById(dto.partnerUserId),
      this.branchesService.findById(dto.branchId),
      this.accountModel.findById(accountOid).exec(),
    ]);

    if (!partner) throw new NotFoundException('Partner not found.');
    if (!branch || !branch.isActive) {
      throw new BadRequestException('Selected branch does not exist.');
    }
    if (!account) throw new NotFoundException('Account not found.');
    if (!account.isActive) {
      throw new BadRequestException('Account is not active.');
    }

    const txNumber = this.generateTransactionNumber();
    const isContribution =
      type === TransactionType.PARTNER_CAPITAL_CONTRIBUTION;

    const tx = new this.transactionModel({
      transactionNumber: txNumber,
      type,
      amountPaise: dto.amountPaise,
      transactionDate: new Date(dto.transactionDate),
      destinationAccountId: isContribution ? accountOid : undefined,
      sourceAccountId: !isContribution ? accountOid : undefined,
      branchId: branchOid,
      partnerUserId: partnerOid,
      paymentMethod:
        dto.paymentMethod ?? TransactionPaymentMethod.BANK_TRANSFER,
      referenceNumber: dto.referenceNumber?.trim() || undefined,
      description: isContribution
        ? `Capital contribution by partner (${partner.name})`
        : `Personal drawings / withdrawal by partner (${partner.name})`,
      notes: dto.notes?.trim() || undefined,
      receiptUrl: dto.receiptUrl?.trim() || undefined,
      status: TransactionStatus.POSTED,
      createdBy: userId,
      updatedBy: userId,
    });

    const balanceDelta = isContribution ? dto.amountPaise : -dto.amountPaise;

    const executeOperation = async (session?: ClientSession) => {
      await account.updateOne(
        { $inc: { currentBalance: balanceDelta }, $set: { updatedBy: userId } },
        { session },
      );
      await tx.save({ session });
    };

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await executeOperation(session);
      });
    } catch (err) {
      if (this.isTransactionNotSupportedError(err)) {
        await executeOperation();
      } else {
        throw err;
      }
    } finally {
      await session.endSession();
    }

    await this.auditService.log({
      entityType: AuditEntityType.TRANSACTION,
      entityId: tx._id as Types.ObjectId,
      action: AuditAction.CREATE,
      changes: {
        type: { from: null, to: tx.type },
        amountPaise: { from: null, to: tx.amountPaise },
        partnerUserId: { from: null, to: partnerOid.toString() },
      },
      performedBy: userId,
    });

    return this.findOne((tx._id as Types.ObjectId).toString());
  }

  async recordCompanyFund(
    type: TransactionType.COMPANY_FUND_WITHDRAWAL | TransactionType.COMPANY_FUND_ADDITION,
    dto: RecordCompanyFundDto,
    userId: Types.ObjectId,
  ) {
    const branchOid = validateObjectId(dto.branchId, 'branchId');
    const branch = await this.branchesService.findById(dto.branchId);
    if (!branch || !branch.isActive) {
      throw new BadRequestException('Selected branch does not exist.');
    }

    let accountDoc: AccountDocument | null = null;
    let accountOid: Types.ObjectId | undefined;
    if (dto.accountId) {
      accountOid = validateObjectId(dto.accountId, 'accountId');
      accountDoc = await this.accountModel.findById(accountOid).exec();
      if (!accountDoc) throw new NotFoundException('Account not found.');
      if (!accountDoc.isActive) {
        throw new BadRequestException('Account is not active.');
      }
    }

    const txNumber = this.generateTransactionNumber();
    const isAddition = type === TransactionType.COMPANY_FUND_ADDITION;

    const tx = new this.transactionModel({
      transactionNumber: txNumber,
      type,
      amountPaise: dto.amountPaise,
      transactionDate: new Date(dto.transactionDate),
      destinationAccountId: isAddition && accountOid ? accountOid : undefined,
      sourceAccountId: !isAddition && accountOid ? accountOid : undefined,
      branchId: branchOid,
      paymentMethod: dto.paymentMethod,
      referenceNumber: dto.referenceNumber?.trim() || undefined,
      description: dto.description.trim(),
      notes: dto.notes?.trim() || undefined,
      receiptUrl: dto.receiptUrl?.trim() || undefined,
      status: TransactionStatus.POSTED,
      createdBy: userId,
      updatedBy: userId,
    });

    const balanceDelta = isAddition ? dto.amountPaise : -dto.amountPaise;

    const executeOperation = async (session?: ClientSession) => {
      if (accountDoc) {
        await accountDoc.updateOne(
          { $inc: { currentBalance: balanceDelta }, $set: { updatedBy: userId } },
          { session },
        );
      }
      await tx.save({ session });
    };

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await executeOperation(session);
      });
    } catch (err) {
      if (this.isTransactionNotSupportedError(err)) {
        await executeOperation();
      } else {
        throw err;
      }
    } finally {
      await session.endSession();
    }

    await this.auditService.log({
      entityType: AuditEntityType.TRANSACTION,
      entityId: tx._id as Types.ObjectId,
      action: AuditAction.CREATE,
      changes: {
        type: { from: null, to: tx.type },
        amountPaise: { from: null, to: tx.amountPaise },
      },
      performedBy: userId,
    });

    return this.findOne((tx._id as Types.ObjectId).toString());
  }

  async recordInternalTransfer(
    dto: RecordInternalTransferDto,
    userId: Types.ObjectId,
  ) {
    if (dto.sourceAccountId === dto.destinationAccountId) {
      throw new BadRequestException(
        'Source and destination accounts must be different.',
      );
    }

    const srcOid = validateObjectId(dto.sourceAccountId, 'sourceAccountId');
    const destOid = validateObjectId(
      dto.destinationAccountId,
      'destinationAccountId',
    );
    const branchOid = validateObjectId(dto.branchId, 'branchId');

    const [srcAcc, destAcc, branch] = await Promise.all([
      this.accountModel.findById(srcOid).exec(),
      this.accountModel.findById(destOid).exec(),
      this.branchesService.findById(dto.branchId),
    ]);

    if (!srcAcc) throw new NotFoundException('Source account not found.');
    if (!destAcc) throw new NotFoundException('Destination account not found.');
    if (!srcAcc.isActive) {
      throw new BadRequestException('Source account is not active.');
    }
    if (!destAcc.isActive) {
      throw new BadRequestException('Destination account is not active.');
    }
    if (!branch || !branch.isActive) {
      throw new BadRequestException('Selected branch does not exist.');
    }

    const txNumber = this.generateTransactionNumber();
    const tx = new this.transactionModel({
      transactionNumber: txNumber,
      type: TransactionType.INTERNAL_TRANSFER,
      amountPaise: dto.amountPaise,
      transactionDate: new Date(dto.transferDate),
      sourceAccountId: srcOid,
      destinationAccountId: destOid,
      branchId: branchOid,
      paymentMethod:
        dto.paymentMethod ?? TransactionPaymentMethod.BANK_TRANSFER,
      referenceNumber: dto.referenceNumber?.trim() || undefined,
      description: `Internal transfer: ${srcAcc.name} → ${destAcc.name}`,
      notes: dto.notes?.trim() || undefined,
      receiptUrl: dto.receiptUrl?.trim() || undefined,
      status: TransactionStatus.POSTED,
      createdBy: userId,
      updatedBy: userId,
    });

    const executeOperation = async (session?: ClientSession) => {
      await srcAcc.updateOne(
        { $inc: { currentBalance: -dto.amountPaise }, $set: { updatedBy: userId } },
        { session },
      );
      await destAcc.updateOne(
        { $inc: { currentBalance: dto.amountPaise }, $set: { updatedBy: userId } },
        { session },
      );
      await tx.save({ session });
    };

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await executeOperation(session);
      });
    } catch (err) {
      if (this.isTransactionNotSupportedError(err)) {
        await executeOperation();
      } else {
        throw err;
      }
    } finally {
      await session.endSession();
    }

    await this.auditService.log({
      entityType: AuditEntityType.TRANSACTION,
      entityId: tx._id as Types.ObjectId,
      action: AuditAction.CREATE,
      changes: {
        type: { from: null, to: tx.type },
        amountPaise: { from: null, to: tx.amountPaise },
        sourceAccountId: { from: null, to: srcOid.toString() },
        destinationAccountId: { from: null, to: destOid.toString() },
      },
      performedBy: userId,
    });

    return this.findOne((tx._id as Types.ObjectId).toString());
  }

  async reverseTransaction(
    id: string,
    dto: ReverseTransactionDto,
    userId: Types.ObjectId,
  ) {
    const txOid = validateObjectId(id, 'transactionId');
    const tx = await this.transactionModel.findById(txOid).exec();
    if (!tx) throw new NotFoundException('Transaction not found.');
    if (tx.status !== TransactionStatus.POSTED) {
      throw new BadRequestException('Only POSTED transactions can be reversed.');
    }
    if (tx.type === TransactionType.TRANSACTION_REVERSAL) {
      throw new BadRequestException('Cannot reverse a reversal transaction.');
    }

    const reason = dto.reversalReason.trim();
    if (!reason) {
      throw new BadRequestException('Reversal reason is required.');
    }

    const reversalTxNumber = this.generateTransactionNumber();
    const reversalTx = new this.transactionModel({
      transactionNumber: reversalTxNumber,
      type: TransactionType.TRANSACTION_REVERSAL,
      amountPaise: tx.amountPaise,
      transactionDate: new Date(),
      sourceAccountId: tx.destinationAccountId, // Inverted
      destinationAccountId: tx.sourceAccountId, // Inverted
      branchId: tx.branchId,
      partnerUserId: tx.partnerUserId,
      saleId: tx.saleId,
      vehicleId: tx.vehicleId,
      allocationId: tx.allocationId,
      expenseId: tx.expenseId,
      paymentMethod: tx.paymentMethod,
      description: `Reversal of ${tx.transactionNumber}: ${reason}`,
      reversalReason: reason,
      status: TransactionStatus.POSTED,
      createdBy: userId,
      updatedBy: userId,
    });

    const executeOperation = async (session?: ClientSession) => {
      const transitioned = await this.transactionModel
        .findOneAndUpdate(
          { _id: tx._id, status: TransactionStatus.POSTED },
          {
            $set: {
              status: TransactionStatus.REVERSED,
              reversalTransactionId: reversalTx._id as Types.ObjectId,
              reversalReason: reason,
              reversedAt: new Date(),
              reversedBy: userId,
              updatedBy: userId,
            },
          },
          { new: true, session },
        )
        .exec();

      if (!transitioned) {
        throw new ConflictException('Transaction has already been reversed.');
      }

      // Revert account balances
      if (tx.destinationAccountId) {
        await this.accountModel.updateOne(
          { _id: tx.destinationAccountId },
          { $inc: { currentBalance: -tx.amountPaise }, $set: { updatedBy: userId } },
          { session },
        );
      }
      if (tx.sourceAccountId) {
        await this.accountModel.updateOne(
          { _id: tx.sourceAccountId },
          { $inc: { currentBalance: tx.amountPaise }, $set: { updatedBy: userId } },
          { session },
        );
      }

      // If it was a partner settlement, restore the allocation's settled amount
      if (
        tx.type === TransactionType.PARTNER_PROFIT_SETTLEMENT &&
        tx.allocationId
      ) {
        const alloc = await this.allocationModel
          .findById(tx.allocationId)
          .session(session ?? null)
          .exec();
        if (alloc) {
          const newSettled = Math.max(
            0,
            alloc.settledAmountPaise - tx.amountPaise,
          );
          alloc.settledAmountPaise = newSettled;
          if (alloc.status !== ProfitAllocationStatus.REVERSED) {
            alloc.status =
              newSettled === 0
                ? ProfitAllocationStatus.PENDING
                : ProfitAllocationStatus.PARTIALLY_SETTLED;
          }
          await alloc.save({ session });
        }
      }

      await reversalTx.save({ session });
    };

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await executeOperation(session);
      });
    } catch (err) {
      if (this.isTransactionNotSupportedError(err)) {
        await executeOperation();
      } else {
        throw err;
      }
    } finally {
      await session.endSession();
    }

    await this.auditService.log({
      entityType: AuditEntityType.TRANSACTION,
      entityId: tx._id as Types.ObjectId,
      action: AuditAction.REVERSE,
      changes: {
        status: { from: TransactionStatus.POSTED, to: TransactionStatus.REVERSED },
        reversalReason: { from: null, to: reason },
      },
      performedBy: userId,
    });

    return this.findOne(id);
  }

  async findAll(query: QueryTransactionsDto) {
    const filter: Record<string, unknown> = {};

    if (query.branchId && query.branchId !== 'all') {
      const branchOid = validateObjectId(query.branchId, 'branchId');
      filter.branchId = branchOid;
    }

    if (query.type) {
      filter.type = query.type;
    }

    if (query.status) {
      filter.status = query.status;
    }

    const andConditions: Record<string, unknown>[] = [];

    if (query.accountId) {
      const accOid = validateObjectId(query.accountId, 'accountId');
      andConditions.push({
        $or: [{ sourceAccountId: accOid }, { destinationAccountId: accOid }],
      });
    }

    if (query.partnerUserId) {
      filter.partnerUserId = validateObjectId(
        query.partnerUserId,
        'partnerUserId',
      );
    }

    if (query.saleId) {
      filter.saleId = validateObjectId(query.saleId, 'saleId');
    }

    if (query.startDate || query.endDate) {
      const dateFilter: Record<string, Date> = {};
      if (query.startDate) {
        dateFilter.$gte = new Date(query.startDate);
      }
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setUTCHours(23, 59, 59, 999);
        dateFilter.$lte = end;
      }
      filter.transactionDate = dateFilter;
    }

    if (query.search?.trim()) {
      const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      andConditions.push({
        $or: [
          { transactionNumber: { $regex: escaped, $options: 'i' } },
          { description: { $regex: escaped, $options: 'i' } },
          { referenceNumber: { $regex: escaped, $options: 'i' } },
          { notes: { $regex: escaped, $options: 'i' } },
        ],
      });
    }

    if (andConditions.length > 0) {
      filter.$and = andConditions;
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const allowedSort = new Set([
      'transactionDate',
      'amountPaise',
      'createdAt',
    ]);
    const sortBy =
      query.sortBy && allowedSort.has(query.sortBy)
        ? query.sortBy
        : 'transactionDate';
    const sortDir = query.sortOrder === 'asc' ? 1 : -1;

    const [items, total] = await Promise.all([
      this.transactionModel
        .find(filter)
        .sort({ [sortBy]: sortDir, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('branchId', 'name code')
        .populate('sourceAccountId', 'name type accountNumber')
        .populate('destinationAccountId', 'name type accountNumber')
        .populate('partnerUserId', 'name email')
        .populate('saleId', 'buyerName salePrice')
        .populate('vehicleId', 'registrationNumber make model')
        .populate('createdBy', 'name email')
        .lean()
        .exec(),
      this.transactionModel.countDocuments(filter).exec(),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async findOne(id: string) {
    const oid = validateObjectId(id, 'transactionId');
    const tx = await this.transactionModel
      .findById(oid)
      .populate('branchId', 'name code')
      .populate('sourceAccountId', 'name type accountNumber')
      .populate('destinationAccountId', 'name type accountNumber')
      .populate('partnerUserId', 'name email')
      .populate('saleId')
      .populate('vehicleId', 'registrationNumber make model')
      .populate('allocationId')
      .populate('createdBy', 'name email')
      .populate('reversedBy', 'name email')
      .lean()
      .exec();

    if (!tx) throw new NotFoundException('Transaction not found.');
    return tx;
  }
}
