import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import {
  ProfitOutcome,
  Sale,
  SaleDocument,
  SaleProfitSnapshot,
  SaleStatus,
} from './schemas/sale.schema';
import {
  Vehicle,
  VehicleDocument,
  VehicleStatus,
  normalizeRegistrationNumber,
} from '../vehicles/schemas/vehicle.schema';
import { Purchase, PurchaseDocument } from '../purchases/schemas/purchase.schema';
import {
  Expense,
  ExpenseDocument,
  ExpenseScope,
} from '../expenses/schemas/expense.schema';
import {
  ProfitAllocation,
  ProfitAllocationDocument,
  ProfitAllocationStatus,
  RecipientType,
} from '../profit-allocations/schemas/profit-allocation.schema';
import { ProfitRuleDocument } from '../profit-rules/schemas/profit-rule.schema';
import { ProfitRulesService } from '../profit-rules/profit-rules.service';
import { BranchesService } from '../branches/branches.service';
import { UsersService } from '../users/users.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, AuditEntityType } from '../audit/schemas/audit-log.schema';
import { CreateSaleDto } from './dto/create-sale.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { QuerySalesDto } from './dto/query-sales.dto';
import { ReverseSaleDto } from './dto/reverse-sale.dto';
import { validateObjectId } from '../common/utils/object-id.util';

export function calculateProfitAllocations(
  profitPaise: number,
  rule: {
    raziPercentage: number;
    nadeemPercentage: number;
    companyPercentage: number;
  },
): {
  raziAmount: number;
  nadeemAmount: number;
  companyAmount: number;
} {
  const profitBi = BigInt(profitPaise);
  // Scale percentages to basis points (e.g. 30% -> 3000 bps, 33.33% -> 3333 bps)
  const raziBps = BigInt(Math.round(rule.raziPercentage * 100));
  const nadeemBps = BigInt(Math.round(rule.nadeemPercentage * 100));

  const raziAmountBi = (profitBi * raziBps) / 10000n;
  const nadeemAmountBi = (profitBi * nadeemBps) / 10000n;
  const companyAmountBi = profitBi - raziAmountBi - nadeemAmountBi;

  return {
    raziAmount: Number(raziAmountBi),
    nadeemAmount: Number(nadeemAmountBi),
    companyAmount: Number(companyAmountBi),
  };
}

@Injectable()
export class SalesService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Sale.name)
    private readonly saleModel: Model<SaleDocument>,
    @InjectModel(Vehicle.name)
    private readonly vehicleModel: Model<VehicleDocument>,
    @InjectModel(Purchase.name)
    private readonly purchaseModel: Model<PurchaseDocument>,
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
    @InjectModel(ProfitAllocation.name)
    private readonly allocationModel: Model<ProfitAllocationDocument>,
    private readonly profitRulesService: ProfitRulesService,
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

  private getEndOfUtcDay(date: Date): Date {
    const end = new Date(date);
    end.setUTCHours(23, 59, 59, 999);
    return end;
  }

  async create(dto: CreateSaleDto, userId: Types.ObjectId) {
    const branchOid = validateObjectId(dto.branchId, 'branchId');
    const branch = await this.branchesService.findById(dto.branchId);
    if (!branch || !branch.isActive) {
      throw new BadRequestException('Selected branch does not exist.');
    }

    const vehicleOid = validateObjectId(dto.vehicleId, 'vehicleId');
    const vehicle = await this.vehicleModel.findById(vehicleOid).lean().exec();
    if (!vehicle) {
      throw new BadRequestException('Selected vehicle does not exist.');
    }
    if (vehicle.branchId.toString() !== branchOid.toString()) {
      throw new BadRequestException(
        'Selected vehicle does not belong to the selected branch.',
      );
    }
    if (
      vehicle.status !== VehicleStatus.AVAILABLE &&
      vehicle.status !== VehicleStatus.RESERVED
    ) {
      throw new BadRequestException(
        `Vehicle with status ${vehicle.status} cannot be sold.`,
      );
    }

    const existingActiveSale = await this.saleModel
      .exists({
        vehicleId: vehicleOid,
        status: { $in: [SaleStatus.DRAFT, SaleStatus.FINALIZED] },
      })
      .exec();
    if (existingActiveSale) {
      throw new ConflictException(
        'An active sale already exists for this vehicle.',
      );
    }

    const sale = new this.saleModel({
      branchId: branchOid,
      vehicleId: vehicleOid,
      activeVehicleId: vehicleOid,
      saleDate: new Date(dto.saleDate),
      salePrice: dto.salePrice,
      buyerName: dto.buyerName.trim(),
      buyerPhone: dto.buyerPhone?.trim() || undefined,
      buyerAddress: dto.buyerAddress?.trim() || undefined,
      paymentNotes: dto.paymentNotes?.trim() || undefined,
      notes: dto.notes?.trim() || undefined,
      status: SaleStatus.DRAFT,
      createdBy: userId,
      updatedBy: userId,
    });

    let saved: SaleDocument;
    try {
      saved = await sale.save();
    } catch (err: unknown) {
      if (
        err &&
        typeof err === 'object' &&
        (err as { code?: number }).code === 11000
      ) {
        throw new ConflictException(
          'An active sale already exists for this vehicle.',
        );
      }
      throw err;
    }

    await this.auditService.log({
      entityType: AuditEntityType.SALE,
      entityId: saved._id as Types.ObjectId,
      action: AuditAction.CREATE,
      changes: {
        status: { from: null, to: SaleStatus.DRAFT },
        vehicleId: { from: null, to: vehicleOid.toString() },
        salePrice: { from: null, to: dto.salePrice },
      },
      performedBy: userId,
    });

    return this.findOne((saved._id as Types.ObjectId).toString());
  }

  async findAll(query: QuerySalesDto) {
    const filter: Record<string, unknown> = {};

    if (query.branchId && query.branchId !== 'all') {
      const branchOid = validateObjectId(query.branchId, 'branchId');
      const branch = await this.branchesService.findById(query.branchId);
      if (!branch || !branch.isActive) {
        throw new BadRequestException('Selected branch does not exist.');
      }
      filter.branchId = branchOid;
    }

    if (query.status) {
      filter.status = query.status;
    }

    if (query.startDate || query.endDate) {
      const dateFilter: Record<string, Date> = {};
      if (query.startDate) {
        dateFilter.$gte = new Date(query.startDate);
      }
      if (query.endDate) {
        dateFilter.$lte = this.getEndOfUtcDay(new Date(query.endDate));
      }
      filter.saleDate = dateFilter;
    }

    if (query.profitFilter === 'profit') {
      filter['snapshot.profitOutcome'] = ProfitOutcome.PROFIT;
    } else if (query.profitFilter === 'loss') {
      filter['snapshot.profitOutcome'] = ProfitOutcome.LOSS_REVIEW_REQUIRED;
    } else if (query.profitFilter === 'breakeven') {
      filter['snapshot.profitOutcome'] = ProfitOutcome.BREAKEVEN;
    }

    if (query.search?.trim()) {
      const raw = query.search.trim();
      const escaped = raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const normalizedReg = normalizeRegistrationNumber(raw).replace(
        /[.*+?^${}()|[\]\\]/g,
        '\\$&',
      );

      const matchingVehicles = await this.vehicleModel
        .find({
          $or: [
            { registrationNumber: { $regex: normalizedReg, $options: 'i' } },
            { make: { $regex: escaped, $options: 'i' } },
            { model: { $regex: escaped, $options: 'i' } },
          ],
        })
        .select('_id')
        .lean()
        .exec();

      const vehicleIds = matchingVehicles.map((v) => v._id);
      const orConditions: Record<string, unknown>[] = [
        { buyerName: { $regex: escaped, $options: 'i' } },
      ];
      if (vehicleIds.length > 0) {
        orConditions.push({ vehicleId: { $in: vehicleIds } });
      }
      filter.$or = orConditions;
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const allowedSort = new Set(['saleDate', 'salePrice', 'createdAt']);
    const sortBy =
      query.sortBy && allowedSort.has(query.sortBy) ? query.sortBy : 'saleDate';
    const sortDir = query.sortOrder === 'asc' ? 1 : -1;

    const [items, total] = await Promise.all([
      this.saleModel
        .find(filter)
        .sort({ [sortBy]: sortDir, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('branchId', 'name code')
        .populate(
          'vehicleId',
          'registrationNumber make model variant manufacturingYear status',
        )
        .lean()
        .exec(),
      this.saleModel.countDocuments(filter).exec(),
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
    const saleOid = validateObjectId(id, 'saleId');
    const sale = await this.saleModel
      .findById(saleOid)
      .populate('branchId', 'name code')
      .populate('vehicleId')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .populate('finalizedBy', 'name email')
      .populate('reversedBy', 'name email')
      .lean()
      .exec();

    if (!sale) {
      throw new NotFoundException('Sale not found.');
    }

    const vehicleObj = sale.vehicleId as unknown as {
      _id: Types.ObjectId;
      purchaseId?: Types.ObjectId;
    } | null;

    const vehicleId = vehicleObj?._id ?? (sale.vehicleId as Types.ObjectId);
    const endOfSaleDay = this.getEndOfUtcDay(new Date(sale.saleDate));

    const [purchase, allExpenses, allocations] = await Promise.all([
      this.purchaseModel.findOne({ vehicleId }).lean().exec(),
      this.expenseModel
        .find({ vehicleId, scope: ExpenseScope.VEHICLE })
        .sort({ expenseDate: 1, createdAt: 1 })
        .populate('paidBy', 'name email')
        .lean()
        .exec(),
      this.allocationModel
        .find({ saleId: saleOid })
        .sort({ recipientType: 1 })
        .populate('recipientUserId', 'name email')
        .lean()
        .exec(),
    ]);

    const eligibleExpenses = allExpenses.filter(
      (e) => new Date(e.expenseDate).getTime() <= endOfSaleDay.getTime(),
    );
    const postSaleExpenses = allExpenses.filter(
      (e) => new Date(e.expenseDate).getTime() > endOfSaleDay.getTime(),
    );

    const branchObj = sale.branchId as unknown as { _id: Types.ObjectId };
    const branchIdForRule = branchObj?._id ?? (sale.branchId as Types.ObjectId);
    const applicableRule =
      sale.status === SaleStatus.DRAFT
        ? await this.profitRulesService.findApplicableRule(
            branchIdForRule,
            endOfSaleDay,
          )
        : null;

    return {
      sale,
      purchase,
      eligibleExpenses,
      postSaleExpenses,
      allocations,
      applicableRule,
    };
  }

  async updateDraft(id: string, dto: UpdateSaleDto, userId: Types.ObjectId) {
    const saleOid = validateObjectId(id, 'saleId');
    const sale = await this.saleModel.findById(saleOid).exec();
    if (!sale) {
      throw new NotFoundException('Sale not found.');
    }
    if (sale.status !== SaleStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT sales can be edited.');
    }

    const changes: Record<string, { from: unknown; to: unknown }> = {};

    if (dto.saleDate !== undefined) {
      const nextDate = new Date(dto.saleDate);
      if (sale.saleDate.getTime() !== nextDate.getTime()) {
        changes.saleDate = { from: sale.saleDate, to: nextDate };
        sale.saleDate = nextDate;
      }
    }
    if (dto.salePrice !== undefined && dto.salePrice !== sale.salePrice) {
      changes.salePrice = { from: sale.salePrice, to: dto.salePrice };
      sale.salePrice = dto.salePrice;
    }
    if (
      dto.buyerName !== undefined &&
      dto.buyerName.trim() !== sale.buyerName
    ) {
      changes.buyerName = { from: sale.buyerName, to: dto.buyerName.trim() };
      sale.buyerName = dto.buyerName.trim();
    }
    if (dto.buyerPhone !== undefined) {
      const next = dto.buyerPhone.trim() || undefined;
      if (next !== sale.buyerPhone) {
        changes.buyerPhone = { from: sale.buyerPhone ?? null, to: next ?? null };
        sale.buyerPhone = next;
      }
    }
    if (dto.buyerAddress !== undefined) {
      const next = dto.buyerAddress.trim() || undefined;
      if (next !== sale.buyerAddress) {
        changes.buyerAddress = {
          from: sale.buyerAddress ?? null,
          to: next ?? null,
        };
        sale.buyerAddress = next;
      }
    }
    if (dto.paymentNotes !== undefined) {
      const next = dto.paymentNotes.trim() || undefined;
      if (next !== sale.paymentNotes) {
        changes.paymentNotes = {
          from: sale.paymentNotes ?? null,
          to: next ?? null,
        };
        sale.paymentNotes = next;
      }
    }
    if (dto.notes !== undefined) {
      const next = dto.notes.trim() || undefined;
      if (next !== sale.notes) {
        changes.notes = { from: sale.notes ?? null, to: next ?? null };
        sale.notes = next;
      }
    }

    sale.updatedBy = userId;
    await sale.save();

    await this.auditService.log({
      entityType: AuditEntityType.SALE,
      entityId: sale._id as Types.ObjectId,
      action: AuditAction.UPDATE,
      changes,
      performedBy: userId,
    });

    return this.findOne(id);
  }

  private async runFinalizeTransaction(
    sale: SaleDocument,
    vehicle: VehicleDocument,
    snapshot: SaleProfitSnapshot,
    rule: ProfitRuleDocument | null,
    userId: Types.ObjectId,
    raziUserId?: Types.ObjectId,
    nadeemUserId?: Types.ObjectId,
    session?: ClientSession,
  ): Promise<void> {
    const now = new Date();
    const prevVehicleStatus = vehicle.status;

    // Atomically transition DRAFT -> FINALIZED so concurrent finalize calls cannot race
    const transitioned = await this.saleModel
      .findOneAndUpdate(
        { _id: sale._id, status: SaleStatus.DRAFT },
        {
          $set: {
            previousVehicleStatus: prevVehicleStatus,
            status: SaleStatus.FINALIZED,
            snapshot,
            finalizedBy: userId,
            finalizedAt: now,
            updatedBy: userId,
          },
        },
        { new: true, session },
      )
      .exec();

    if (!transitioned) {
      throw new ConflictException(
        'Sale is no longer in DRAFT status and cannot be finalized.',
      );
    }

    vehicle.status = VehicleStatus.SOLD;
    vehicle.updatedBy = userId;

    try {
      await vehicle.save({ session });

      if (snapshot.profitPaise > 0 && rule) {
        const { raziAmount, nadeemAmount, companyAmount } =
          calculateProfitAllocations(snapshot.profitPaise, rule);

        const ruleSnapshot = {
          raziPercentage: rule.raziPercentage,
          nadeemPercentage: rule.nadeemPercentage,
          companyPercentage: rule.companyPercentage,
          effectiveFrom: rule.effectiveFrom,
        };

        const docs = [
          {
            saleId: sale._id,
            branchId: sale.branchId,
            recipientType: RecipientType.RAZI,
            recipientUserId: raziUserId,
            percentage: rule.raziPercentage,
            amountPaise: raziAmount,
            ruleId: rule._id,
            ruleSnapshot,
            status: ProfitAllocationStatus.PENDING,
            createdBy: userId,
          },
          {
            saleId: sale._id,
            branchId: sale.branchId,
            recipientType: RecipientType.NADEEM,
            recipientUserId: nadeemUserId,
            percentage: rule.nadeemPercentage,
            amountPaise: nadeemAmount,
            ruleId: rule._id,
            ruleSnapshot,
            status: ProfitAllocationStatus.PENDING,
            createdBy: userId,
          },
          {
            saleId: sale._id,
            branchId: sale.branchId,
            recipientType: RecipientType.COMPANY,
            percentage: rule.companyPercentage,
            amountPaise: companyAmount,
            ruleId: rule._id,
            ruleSnapshot,
            status: ProfitAllocationStatus.PENDING,
            createdBy: userId,
          },
        ];

        await this.allocationModel.insertMany(docs, { session });
      }
    } catch (err) {
      if (!session) {
        // Standalone MongoDB manual rollback
        await this.allocationModel.deleteMany({ saleId: sale._id }).exec();
        vehicle.status = prevVehicleStatus;
        await vehicle.save();
        sale.status = SaleStatus.DRAFT;
        sale.snapshot = undefined;
        sale.previousVehicleStatus = undefined;
        sale.finalizedBy = undefined;
        sale.finalizedAt = undefined;
        await sale.save();
      }
      throw err;
    }
  }

  async finalize(id: string, userId: Types.ObjectId) {
    const saleOid = validateObjectId(id, 'saleId');
    const sale = await this.saleModel.findById(saleOid).exec();
    if (!sale) {
      throw new NotFoundException('Sale not found.');
    }
    if (sale.status !== SaleStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT sales can be finalized.');
    }

    const vehicle = await this.vehicleModel.findById(sale.vehicleId).exec();
    if (!vehicle) {
      throw new BadRequestException('Associated vehicle not found.');
    }
    if (vehicle.branchId.toString() !== sale.branchId.toString()) {
      throw new BadRequestException(
        'Vehicle branch does not match sale branch.',
      );
    }
    if (
      vehicle.status !== VehicleStatus.AVAILABLE &&
      vehicle.status !== VehicleStatus.RESERVED
    ) {
      throw new BadRequestException(
        `Vehicle with status ${vehicle.status} cannot be finalized for sale.`,
      );
    }

    const purchase = await this.purchaseModel
      .findOne({ vehicleId: vehicle._id })
      .lean()
      .exec();
    if (!purchase) {
      throw new BadRequestException(
        'Purchase record for this vehicle is missing.',
      );
    }

    const endOfSaleDay = this.getEndOfUtcDay(new Date(sale.saleDate));
    const expenseAgg = await this.expenseModel
      .aggregate<{ total: number }>([
        {
          $match: {
            vehicleId: vehicle._id,
            scope: ExpenseScope.VEHICLE,
            expenseDate: { $lte: endOfSaleDay },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ])
      .exec();

    const purchasePricePaise = purchase.purchasePrice;
    const totalExpensesPaise = expenseAgg[0]?.total ?? 0;
    const totalInvestmentPaise = purchasePricePaise + totalExpensesPaise;
    const profitPaise = sale.salePrice - totalInvestmentPaise;

    let profitOutcome: ProfitOutcome;
    if (profitPaise > 0) {
      profitOutcome = ProfitOutcome.PROFIT;
    } else if (profitPaise < 0) {
      profitOutcome = ProfitOutcome.LOSS_REVIEW_REQUIRED;
    } else {
      profitOutcome = ProfitOutcome.BREAKEVEN;
    }

    let rule: ProfitRuleDocument | null = null;
    if (profitPaise > 0) {
      rule = await this.profitRulesService.findApplicableRule(
        sale.branchId,
        endOfSaleDay,
      );
      if (!rule) {
        throw new BadRequestException(
          'No active profit-sharing rule configured for this branch on the sale date. Please configure a rule in Settings before finalizing.',
        );
      }
      const pctSum =
        rule.raziPercentage + rule.nadeemPercentage + rule.companyPercentage;
      if (Math.abs(pctSum - 100) > 1e-6) {
        throw new BadRequestException(
          'Applicable profit-sharing rule percentages do not sum to 100%.',
        );
      }
    }

    const users = await this.usersService.findAll();
    const raziUser = users.find(
      (u) =>
        u.name.toLowerCase().includes('razi') ||
        u.email.toLowerCase().includes('razi'),
    );
    const nadeemUser = users.find(
      (u) =>
        u.name.toLowerCase().includes('nadeem') ||
        u.email.toLowerCase().includes('nadeem'),
    );

    const snapshot: SaleProfitSnapshot = {
      purchasePricePaise,
      totalExpensesPaise,
      totalInvestmentPaise,
      salePricePaise: sale.salePrice,
      profitPaise,
      calculatedAt: new Date(),
      profitOutcome,
    };

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.runFinalizeTransaction(
          sale,
          vehicle,
          snapshot,
          rule,
          userId,
          raziUser?._id as Types.ObjectId | undefined,
          nadeemUser?._id as Types.ObjectId | undefined,
          session,
        );
      });
    } catch (err) {
      if (this.isTransactionNotSupportedError(err)) {
        await this.runFinalizeTransaction(
          sale,
          vehicle,
          snapshot,
          rule,
          userId,
          raziUser?._id as Types.ObjectId | undefined,
          nadeemUser?._id as Types.ObjectId | undefined,
        );
      } else {
        throw err;
      }
    } finally {
      await session.endSession();
    }

    await this.auditService.log({
      entityType: AuditEntityType.SALE,
      entityId: sale._id as Types.ObjectId,
      action: AuditAction.FINALIZE,
      changes: {
        status: { from: SaleStatus.DRAFT, to: SaleStatus.FINALIZED },
        profitPaise: { from: null, to: profitPaise },
        profitOutcome: { from: null, to: profitOutcome },
      },
      performedBy: userId,
    });

    if (profitPaise > 0 && rule) {
      await this.auditService.log({
        entityType: AuditEntityType.PROFIT_ALLOCATION,
        entityId: sale._id as Types.ObjectId,
        action: AuditAction.CREATE,
        changes: {
          ruleId: { from: null, to: (rule._id as Types.ObjectId).toString() },
          profitPaise: { from: null, to: profitPaise },
        },
        performedBy: userId,
      });
    }

    return this.findOne(id);
  }

  private async runReverseTransaction(
    sale: SaleDocument,
    reason: string,
    userId: Types.ObjectId,
    session?: ClientSession,
  ): Promise<void> {
    const now = new Date();
    const transitioned = await this.saleModel
      .findOneAndUpdate(
        { _id: sale._id, status: SaleStatus.FINALIZED },
        {
          $set: {
            status: SaleStatus.REVERSED,
            reversedBy: userId,
            reversedAt: now,
            reversalReason: reason,
            updatedBy: userId,
          },
          $unset: { activeVehicleId: 1 },
        },
        { new: true, session },
      )
      .exec();

    if (!transitioned) {
      throw new ConflictException(
        'Sale is no longer in FINALIZED status and cannot be reversed.',
      );
    }

    await this.allocationModel
      .updateMany(
        { saleId: sale._id },
        { $set: { status: ProfitAllocationStatus.REVERSED } },
        { session },
      )
      .exec();

    const otherActiveSale = await this.saleModel
      .exists({
        _id: { $ne: sale._id },
        vehicleId: sale.vehicleId,
        status: { $in: [SaleStatus.DRAFT, SaleStatus.FINALIZED] },
      })
      .session(session ?? null)
      .exec();

    if (!otherActiveSale) {
      const restoreStatus =
        sale.previousVehicleStatus ?? VehicleStatus.AVAILABLE;
      await this.vehicleModel
        .updateOne(
          { _id: sale.vehicleId, status: VehicleStatus.SOLD },
          { $set: { status: restoreStatus, updatedBy: userId } },
          { session },
        )
        .exec();
    }
  }

  async reverse(id: string, dto: ReverseSaleDto, userId: Types.ObjectId) {
    const saleOid = validateObjectId(id, 'saleId');
    const sale = await this.saleModel.findById(saleOid).exec();
    if (!sale) {
      throw new NotFoundException('Sale not found.');
    }
    if (sale.status !== SaleStatus.FINALIZED) {
      throw new BadRequestException('Only FINALIZED sales can be reversed.');
    }

    const reason = dto.reversalReason.trim();
    if (!reason) {
      throw new BadRequestException('Reversal reason is required.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.runReverseTransaction(sale, reason, userId, session);
      });
    } catch (err) {
      if (this.isTransactionNotSupportedError(err)) {
        await this.runReverseTransaction(sale, reason, userId);
      } else {
        throw err;
      }
    } finally {
      await session.endSession();
    }

    await this.auditService.log({
      entityType: AuditEntityType.SALE,
      entityId: sale._id as Types.ObjectId,
      action: AuditAction.REVERSE,
      changes: {
        status: { from: SaleStatus.FINALIZED, to: SaleStatus.REVERSED },
        reversalReason: { from: null, to: reason },
      },
      performedBy: userId,
    });

    return this.findOne(id);
  }
}
