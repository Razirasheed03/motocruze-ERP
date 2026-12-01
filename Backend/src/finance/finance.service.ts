import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Account,
  AccountDocument,
  AccountType,
} from '../accounts/schemas/account.schema';
import {
  Transaction,
  TransactionDocument,
  TransactionStatus,
  TransactionType,
} from '../transactions/schemas/transaction.schema';
import { Sale, SaleDocument, SaleStatus } from '../sales/schemas/sale.schema';
import {
  ProfitAllocation,
  ProfitAllocationDocument,
  ProfitAllocationStatus,
  RecipientType,
} from '../profit-allocations/schemas/profit-allocation.schema';
import {
  Expense,
  ExpenseDocument,
} from '../expenses/schemas/expense.schema';
import { UsersService } from '../users/users.service';
import { BranchesService } from '../branches/branches.service';
import { validateObjectId } from '../common/utils/object-id.util';

@Injectable()
export class FinanceService {
  constructor(
    @InjectModel(Account.name)
    private readonly accountModel: Model<AccountDocument>,
    @InjectModel(Transaction.name)
    private readonly transactionModel: Model<TransactionDocument>,
    @InjectModel(Sale.name)
    private readonly saleModel: Model<SaleDocument>,
    @InjectModel(ProfitAllocation.name)
    private readonly allocationModel: Model<ProfitAllocationDocument>,
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
    private readonly usersService: UsersService,
    private readonly branchesService: BranchesService,
  ) {}

  private getEndOfUtcDay(date: Date): Date {
    const end = new Date(date);
    end.setUTCHours(23, 59, 59, 999);
    return end;
  }

  async getOverview(branchId?: string) {
    const branchFilter: Record<string, unknown> = {};
    const accountFilter: Record<string, unknown> = { isActive: true };

    if (branchId && branchId !== 'all') {
      const branchOid = validateObjectId(branchId, 'branchId');
      const branch = await this.branchesService.findById(branchId);
      if (!branch || !branch.isActive) {
        throw new BadRequestException('Selected branch does not exist.');
      }
      branchFilter.branchId = branchOid;
      accountFilter.$or = [{ branchId: branchOid }, { branchId: null }];
    }

    // 1. Account balances (Cash & Bank)
    const accounts = await this.accountModel.find(accountFilter).lean().exec();
    let totalCashPaise = 0;
    let totalBankPaise = 0;
    for (const acc of accounts) {
      if (acc.type === AccountType.CASH) {
        totalCashPaise += acc.currentBalance;
      } else {
        totalBankPaise += acc.currentBalance;
      }
    }

    // 2. Customer receivables (Finalized sales vs received payments)
    const [finalizedSales, salePaymentsAgg] = await Promise.all([
      this.saleModel
        .find({ ...branchFilter, status: SaleStatus.FINALIZED })
        .select('_id salePrice')
        .lean()
        .exec(),
      this.transactionModel
        .aggregate<{ totalPaid: number }>([
          {
            $match: {
              ...branchFilter,
              type: TransactionType.CUSTOMER_SALE_PAYMENT,
              status: TransactionStatus.POSTED,
            },
          },
          { $group: { _id: null, totalPaid: { $sum: '$amountPaise' } } },
        ])
        .exec(),
    ]);

    const totalFinalizedSalePrice = finalizedSales.reduce(
      (sum, s) => sum + s.salePrice,
      0,
    );
    const totalSalePaymentsReceived = salePaymentsAgg[0]?.totalPaid ?? 0;
    const totalReceivablesPaise = Math.max(
      0,
      totalFinalizedSalePrice - totalSalePaymentsReceived,
    );

    // 3. Partner balances (Razi & Nadeem)
    const partners = await this.usersService.findAll();
    const partnerBalances = await Promise.all(
      partners.map(async (partner) => {
        const partnerOid = partner._id as Types.ObjectId;
        const recipientType =
          partner.name.toLowerCase().includes('razi') ||
          partner.email.toLowerCase().includes('razi')
            ? RecipientType.RAZI
            : RecipientType.NADEEM;

        const [
          allocAgg,
          reimburseEntitledAgg,
          reimbursePaidAgg,
          capitalAgg,
          drawingsAgg,
        ] = await Promise.all([
          this.allocationModel
            .aggregate<{ totalAlloc: number; totalSettled: number }>([
              {
                $match: {
                  ...branchFilter,
                  recipientType,
                  status: { $ne: ProfitAllocationStatus.REVERSED },
                },
              },
              {
                $group: {
                  _id: null,
                  totalAlloc: { $sum: '$amountPaise' },
                  totalSettled: { $sum: '$settledAmountPaise' },
                },
              },
            ])
            .exec(),
          this.expenseModel
            .aggregate<{ total: number }>([
              { $match: { ...branchFilter, paidBy: partnerOid } },
              { $group: { _id: null, total: { $sum: '$amount' } } },
            ])
            .exec(),
          this.transactionModel
            .aggregate<{ total: number }>([
              {
                $match: {
                  ...branchFilter,
                  partnerUserId: partnerOid,
                  type: TransactionType.PARTNER_REIMBURSEMENT,
                  status: TransactionStatus.POSTED,
                },
              },
              { $group: { _id: null, total: { $sum: '$amountPaise' } } },
            ])
            .exec(),
          this.transactionModel
            .aggregate<{ total: number }>([
              {
                $match: {
                  ...branchFilter,
                  partnerUserId: partnerOid,
                  type: TransactionType.PARTNER_CAPITAL_CONTRIBUTION,
                  status: TransactionStatus.POSTED,
                },
              },
              { $group: { _id: null, total: { $sum: '$amountPaise' } } },
            ])
            .exec(),
          this.transactionModel
            .aggregate<{ total: number }>([
              {
                $match: {
                  ...branchFilter,
                  partnerUserId: partnerOid,
                  type: TransactionType.PARTNER_WITHDRAWAL,
                  status: TransactionStatus.POSTED,
                },
              },
              { $group: { _id: null, total: { $sum: '$amountPaise' } } },
            ])
            .exec(),
        ]);

        const profitAllocatedPaise = allocAgg[0]?.totalAlloc ?? 0;
        const profitSettledPaise = allocAgg[0]?.totalSettled ?? 0;
        const profitPayablePaise = Math.max(
          0,
          profitAllocatedPaise - profitSettledPaise,
        );

        const reimbursementsEntitledPaise =
          reimburseEntitledAgg[0]?.total ?? 0;
        const reimbursementsPaidPaise = reimbursePaidAgg[0]?.total ?? 0;
        const reimbursementsPayablePaise = Math.max(
          0,
          reimbursementsEntitledPaise - reimbursementsPaidPaise,
        );

        const capitalContributedPaise = capitalAgg[0]?.total ?? 0;
        const capitalWithdrawnPaise = drawingsAgg[0]?.total ?? 0;
        const netCapitalPaise =
          capitalContributedPaise - capitalWithdrawnPaise;

        const totalNetPayablePaise =
          profitPayablePaise + reimbursementsPayablePaise;

        return {
          userId: partnerOid.toString(),
          name: partner.name,
          email: partner.email,
          recipientType,
          profitAllocatedPaise,
          profitSettledPaise,
          profitPayablePaise,
          reimbursementsEntitledPaise,
          reimbursementsPaidPaise,
          reimbursementsPayablePaise,
          capitalContributedPaise,
          capitalWithdrawnPaise,
          netCapitalPaise,
          totalNetPayablePaise,
        };
      }),
    );

    // 4. Company fund ledger balance
    const [companyAllocAgg, companyTxAgg] = await Promise.all([
      this.allocationModel
        .aggregate<{ totalAlloc: number }>([
          {
            $match: {
              ...branchFilter,
              recipientType: RecipientType.COMPANY,
              status: { $ne: ProfitAllocationStatus.REVERSED },
            },
          },
          { $group: { _id: null, totalAlloc: { $sum: '$amountPaise' } } },
        ])
        .exec(),
      this.transactionModel
        .aggregate<{ _id: TransactionType; total: number }>([
          {
            $match: {
              ...branchFilter,
              type: {
                $in: [
                  TransactionType.COMPANY_FUND_ADDITION,
                  TransactionType.COMPANY_FUND_WITHDRAWAL,
                ],
              },
              status: TransactionStatus.POSTED,
            },
          },
          { $group: { _id: '$type', total: { $sum: '$amountPaise' } } },
        ])
        .exec(),
    ]);

    const companyAllocatedPaise = companyAllocAgg[0]?.totalAlloc ?? 0;
    let companyAdditionsPaise = 0;
    let companyWithdrawalsPaise = 0;
    for (const row of companyTxAgg) {
      if (row._id === TransactionType.COMPANY_FUND_ADDITION) {
        companyAdditionsPaise = row.total;
      } else if (row._id === TransactionType.COMPANY_FUND_WITHDRAWAL) {
        companyWithdrawalsPaise = row.total;
      }
    }

    const companyFundBalancePaise =
      companyAllocatedPaise +
      companyAdditionsPaise -
      companyWithdrawalsPaise;

    // 5. Recent transactions
    const recentTransactions = await this.transactionModel
      .find({ ...branchFilter, status: TransactionStatus.POSTED })
      .sort({ transactionDate: -1, createdAt: -1 })
      .limit(8)
      .populate('branchId', 'name code')
      .populate('sourceAccountId', 'name type')
      .populate('destinationAccountId', 'name type')
      .populate('partnerUserId', 'name email')
      .populate('saleId', 'buyerName')
      .populate('vehicleId', 'registrationNumber make model')
      .lean()
      .exec();

    return {
      totalCashPaise,
      totalBankPaise,
      totalReceivablesPaise,
      companyFund: {
        allocatedPaise: companyAllocatedPaise,
        additionsPaise: companyAdditionsPaise,
        withdrawalsPaise: companyWithdrawalsPaise,
        balancePaise: companyFundBalancePaise,
      },
      partnerBalances,
      recentTransactions,
      accounts,
    };
  }

  async getPartnerLedger(
    partnerId: string,
    params: { branchId?: string; startDate?: string; endDate?: string },
  ) {
    const partnerOid = validateObjectId(partnerId, 'partnerId');
    const partner = await this.usersService.findById(partnerId);
    if (!partner) throw new NotFoundException('Partner not found.');

    const recipientType =
      partner.name.toLowerCase().includes('razi') ||
      partner.email.toLowerCase().includes('razi')
        ? RecipientType.RAZI
        : RecipientType.NADEEM;

    const branchFilter: Record<string, unknown> = {};
    if (params.branchId && params.branchId !== 'all') {
      const bOid = validateObjectId(params.branchId, 'branchId');
      branchFilter.branchId = bOid;
    }

    const dateFilter: Record<string, Date> = {};
    if (params.startDate) dateFilter.$gte = new Date(params.startDate);
    if (params.endDate)
      dateFilter.$lte = this.getEndOfUtcDay(new Date(params.endDate));
    const hasDateFilter = Object.keys(dateFilter).length > 0;

    // Fetch profit allocations for this partner
    const allocQuery: Record<string, unknown> = {
      ...branchFilter,
      recipientType,
    };
    if (hasDateFilter) allocQuery.createdAt = dateFilter;

    const allocations = await this.allocationModel
      .find(allocQuery)
      .sort({ createdAt: -1 })
      .populate('saleId', 'saleDate salePrice buyerName snapshot')
      .populate('branchId', 'name code')
      .lean()
      .exec();

    // Fetch transactions involving this partner
    const txQuery: Record<string, unknown> = {
      ...branchFilter,
      partnerUserId: partnerOid,
    };
    if (hasDateFilter) txQuery.transactionDate = dateFilter;

    const transactions = await this.transactionModel
      .find(txQuery)
      .sort({ transactionDate: -1, createdAt: -1 })
      .populate('sourceAccountId', 'name type')
      .populate('destinationAccountId', 'name type')
      .populate('branchId', 'name code')
      .populate('allocationId')
      .lean()
      .exec();

    // Fetch expenses paid by this partner
    const expQuery: Record<string, unknown> = {
      ...branchFilter,
      paidBy: partnerOid,
    };
    if (hasDateFilter) expQuery.expenseDate = dateFilter;

    const expensesPaid = await this.expenseModel
      .find(expQuery)
      .sort({ expenseDate: -1, createdAt: -1 })
      .populate('vehicleId', 'registrationNumber make model')
      .populate('branchId', 'name code')
      .lean()
      .exec();

    // Calculate totals across ALL time for this partner (or filtered branch)
    const [allAllocAgg, allExpAgg, allTxAgg] = await Promise.all([
      this.allocationModel
        .aggregate<{ totalAlloc: number; totalSettled: number }>([
          {
            $match: {
              ...branchFilter,
              recipientType,
              status: { $ne: ProfitAllocationStatus.REVERSED },
            },
          },
          {
            $group: {
              _id: null,
              totalAlloc: { $sum: '$amountPaise' },
              totalSettled: { $sum: '$settledAmountPaise' },
            },
          },
        ])
        .exec(),
      this.expenseModel
        .aggregate<{ total: number }>([
          { $match: { ...branchFilter, paidBy: partnerOid } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ])
        .exec(),
      this.transactionModel
        .aggregate<{ _id: TransactionType; total: number }>([
          {
            $match: {
              ...branchFilter,
              partnerUserId: partnerOid,
              status: TransactionStatus.POSTED,
            },
          },
          { $group: { _id: '$type', total: { $sum: '$amountPaise' } } },
        ])
        .exec(),
    ]);

    const profitAllocatedPaise = allAllocAgg[0]?.totalAlloc ?? 0;
    const profitSettledPaise = allAllocAgg[0]?.totalSettled ?? 0;
    const profitPayablePaise = Math.max(
      0,
      profitAllocatedPaise - profitSettledPaise,
    );

    const reimbursementsEntitledPaise = allExpAgg[0]?.total ?? 0;
    let reimbursementsPaidPaise = 0;
    let capitalContributedPaise = 0;
    let capitalWithdrawnPaise = 0;

    for (const row of allTxAgg) {
      if (row._id === TransactionType.PARTNER_REIMBURSEMENT) {
        reimbursementsPaidPaise = row.total;
      } else if (row._id === TransactionType.PARTNER_CAPITAL_CONTRIBUTION) {
        capitalContributedPaise = row.total;
      } else if (row._id === TransactionType.PARTNER_WITHDRAWAL) {
        capitalWithdrawnPaise = row.total;
      }
    }

    const reimbursementsPayablePaise = Math.max(
      0,
      reimbursementsEntitledPaise - reimbursementsPaidPaise,
    );
    const netCapitalPaise = capitalContributedPaise - capitalWithdrawnPaise;
    const totalNetPayablePaise =
      profitPayablePaise + reimbursementsPayablePaise;

    return {
      partner: {
        id: partnerOid.toString(),
        name: partner.name,
        email: partner.email,
        recipientType,
      },
      summary: {
        profitAllocatedPaise,
        profitSettledPaise,
        profitPayablePaise,
        reimbursementsEntitledPaise,
        reimbursementsPaidPaise,
        reimbursementsPayablePaise,
        capitalContributedPaise,
        capitalWithdrawnPaise,
        netCapitalPaise,
        totalNetPayablePaise,
      },
      allocations,
      transactions,
      expensesPaid,
    };
  }

  async getCompanyFundLedger(params: {
    branchId?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const branchFilter: Record<string, unknown> = {};
    if (params.branchId && params.branchId !== 'all') {
      const bOid = validateObjectId(params.branchId, 'branchId');
      branchFilter.branchId = bOid;
    }

    const dateFilter: Record<string, Date> = {};
    if (params.startDate) dateFilter.$gte = new Date(params.startDate);
    if (params.endDate)
      dateFilter.$lte = this.getEndOfUtcDay(new Date(params.endDate));
    const hasDateFilter = Object.keys(dateFilter).length > 0;

    const allocQuery: Record<string, unknown> = {
      ...branchFilter,
      recipientType: RecipientType.COMPANY,
    };
    if (hasDateFilter) allocQuery.createdAt = dateFilter;

    const txQuery: Record<string, unknown> = {
      ...branchFilter,
      type: {
        $in: [
          TransactionType.COMPANY_FUND_ADDITION,
          TransactionType.COMPANY_FUND_WITHDRAWAL,
        ],
      },
    };
    if (hasDateFilter) txQuery.transactionDate = dateFilter;

    const [allocations, transactions, allAllocAgg, allTxAgg] =
      await Promise.all([
        this.allocationModel
          .find(allocQuery)
          .sort({ createdAt: -1 })
          .populate('saleId', 'saleDate salePrice buyerName snapshot')
          .populate('branchId', 'name code')
          .lean()
          .exec(),
        this.transactionModel
          .find(txQuery)
          .sort({ transactionDate: -1, createdAt: -1 })
          .populate('sourceAccountId', 'name type')
          .populate('destinationAccountId', 'name type')
          .populate('branchId', 'name code')
          .lean()
          .exec(),
        this.allocationModel
          .aggregate<{ total: number }>([
            {
              $match: {
                ...branchFilter,
                recipientType: RecipientType.COMPANY,
                status: { $ne: ProfitAllocationStatus.REVERSED },
              },
            },
            { $group: { _id: null, total: { $sum: '$amountPaise' } } },
          ])
          .exec(),
        this.transactionModel
          .aggregate<{ _id: TransactionType; total: number }>([
            {
              $match: {
                ...branchFilter,
                type: {
                  $in: [
                    TransactionType.COMPANY_FUND_ADDITION,
                    TransactionType.COMPANY_FUND_WITHDRAWAL,
                  ],
                },
                status: TransactionStatus.POSTED,
              },
            },
            { $group: { _id: '$type', total: { $sum: '$amountPaise' } } },
          ])
          .exec(),
      ]);

    const totalAllocatedPaise = allAllocAgg[0]?.total ?? 0;
    let totalAdditionsPaise = 0;
    let totalWithdrawalsPaise = 0;
    for (const row of allTxAgg) {
      if (row._id === TransactionType.COMPANY_FUND_ADDITION) {
        totalAdditionsPaise = row.total;
      } else if (row._id === TransactionType.COMPANY_FUND_WITHDRAWAL) {
        totalWithdrawalsPaise = row.total;
      }
    }

    const currentBalancePaise =
      totalAllocatedPaise + totalAdditionsPaise - totalWithdrawalsPaise;

    return {
      summary: {
        totalAllocatedPaise,
        totalAdditionsPaise,
        totalWithdrawalsPaise,
        currentBalancePaise,
      },
      allocations,
      transactions,
    };
  }

  async getCustomerReceivables(params: {
    branchId?: string;
    search?: string;
  }) {
    const branchFilter: Record<string, unknown> = {};
    if (params.branchId && params.branchId !== 'all') {
      const bOid = validateObjectId(params.branchId, 'branchId');
      branchFilter.branchId = bOid;
    }

    const sales = await this.saleModel
      .find({ ...branchFilter, status: SaleStatus.FINALIZED })
      .sort({ saleDate: -1, createdAt: -1 })
      .populate('branchId', 'name code')
      .populate('vehicleId', 'registrationNumber make model manufacturingYear')
      .lean()
      .exec();

    const saleIds = sales.map((s) => s._id as Types.ObjectId);

    const paymentsAgg = await this.transactionModel
      .aggregate<{
        _id: Types.ObjectId;
        totalPaid: number;
        lastPaymentDate: Date;
        paymentsCount: number;
      }>([
        {
          $match: {
            saleId: { $in: saleIds },
            type: TransactionType.CUSTOMER_SALE_PAYMENT,
            status: TransactionStatus.POSTED,
          },
        },
        {
          $group: {
            _id: '$saleId',
            totalPaid: { $sum: '$amountPaise' },
            lastPaymentDate: { $max: '$transactionDate' },
            paymentsCount: { $sum: 1 },
          },
        },
      ])
      .exec();

    const paymentMap = new Map<
      string,
      { totalPaid: number; lastPaymentDate?: Date; paymentsCount: number }
    >();
    for (const p of paymentsAgg) {
      paymentMap.set(p._id.toString(), {
        totalPaid: p.totalPaid,
        lastPaymentDate: p.lastPaymentDate,
        paymentsCount: p.paymentsCount,
      });
    }

    let searchFilter = params.search?.trim().toLowerCase();

    const receivables = sales
      .map((sale) => {
        const p = paymentMap.get(sale._id.toString());
        const totalPaidPaise = p?.totalPaid ?? 0;
        const balanceDuePaise = Math.max(0, sale.salePrice - totalPaidPaise);
        const paymentStatus =
          balanceDuePaise === 0
            ? 'PAID'
            : totalPaidPaise > 0
            ? 'PARTIALLY_PAID'
            : 'UNPAID';

        return {
          saleId: sale._id.toString(),
          saleDate: sale.saleDate,
          salePricePaise: sale.salePrice,
          totalPaidPaise,
          balanceDuePaise,
          paymentStatus,
          buyerName: sale.buyerName,
          buyerPhone: sale.buyerPhone,
          branch: sale.branchId,
          vehicle: sale.vehicleId,
          lastPaymentDate: p?.lastPaymentDate,
          paymentsCount: p?.paymentsCount ?? 0,
        };
      })
      .filter((item) => {
        if (!searchFilter) return true;
        const buyer = item.buyerName.toLowerCase();
        const v = item.vehicle as {
          registrationNumber?: string;
          make?: string;
          model?: string;
        } | null;
        const reg = v?.registrationNumber?.toLowerCase() ?? '';
        const make = v?.make?.toLowerCase() ?? '';
        const model = v?.model?.toLowerCase() ?? '';
        return (
          buyer.includes(searchFilter) ||
          reg.includes(searchFilter) ||
          make.includes(searchFilter) ||
          model.includes(searchFilter)
        );
      });

    return receivables;
  }

  async getReconciliationReport(branchId?: string) {
    const filter: Record<string, unknown> = {};
    if (branchId && branchId !== 'all') {
      const bOid = validateObjectId(branchId, 'branchId');
      filter.$or = [{ branchId: bOid }, { branchId: null }];
    }

    const accounts = await this.accountModel.find(filter).lean().exec();

    const reconciliations = await Promise.all(
      accounts.map(async (acc) => {
        const accOid = acc._id as Types.ObjectId;

        const [creditsAgg, debitsAgg] = await Promise.all([
          this.transactionModel
            .aggregate<{ total: number }>([
              {
                $match: {
                  destinationAccountId: accOid,
                  status: TransactionStatus.POSTED,
                },
              },
              { $group: { _id: null, total: { $sum: '$amountPaise' } } },
            ])
            .exec(),
          this.transactionModel
            .aggregate<{ total: number }>([
              {
                $match: {
                  sourceAccountId: accOid,
                  status: TransactionStatus.POSTED,
                },
              },
              { $group: { _id: null, total: { $sum: '$amountPaise' } } },
            ])
            .exec(),
        ]);

        const totalCredits = creditsAgg[0]?.total ?? 0;
        const totalDebits = debitsAgg[0]?.total ?? 0;
        const computedBalance = acc.openingBalance + totalCredits - totalDebits;
        const isReconciled = computedBalance === acc.currentBalance;

        return {
          accountId: accOid.toString(),
          accountName: acc.name,
          accountType: acc.type,
          openingBalancePaise: acc.openingBalance,
          totalCreditsPaise: totalCredits,
          totalDebitsPaise: totalDebits,
          computedBalancePaise: computedBalance,
          actualCurrentBalancePaise: acc.currentBalance,
          discrepancyPaise: acc.currentBalance - computedBalance,
          isReconciled,
        };
      }),
    );

    return {
      reconciliations,
      allReconciled: reconciliations.every((r) => r.isReconciled),
    };
  }
}
