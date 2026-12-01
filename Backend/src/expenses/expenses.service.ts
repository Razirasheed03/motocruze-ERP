import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Expense,
  ExpenseDocument,
  ExpenseScope,
} from './schemas/expense.schema';
import { Vehicle, VehicleDocument } from '../vehicles/schemas/vehicle.schema';
import { Sale, SaleDocument, SaleStatus } from '../sales/schemas/sale.schema';
import { BranchesService } from '../branches/branches.service';
import { UsersService } from '../users/users.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, AuditEntityType } from '../audit/schemas/audit-log.schema';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { QueryExpensesDto } from './dto/query-expenses.dto';
import { validateObjectId } from '../common/utils/object-id.util';

@Injectable()
export class ExpensesService {
  constructor(
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
    @InjectModel(Vehicle.name)
    private readonly vehicleModel: Model<VehicleDocument>,
    @InjectModel(Sale.name)
    private readonly saleModel: Model<SaleDocument>,
    private readonly branchesService: BranchesService,
    private readonly usersService: UsersService,
    private readonly auditService: AuditService,
  ) {}

  private async ensureNotLockedByFinalizedSale(
    vehicleId: Types.ObjectId,
    expenseDate: Date,
  ): Promise<void> {
    const finalizedSale = await this.saleModel
      .findOne({ vehicleId, status: SaleStatus.FINALIZED })
      .select('saleDate')
      .lean()
      .exec();

    if (!finalizedSale) return;

    const endOfSaleDay = new Date(finalizedSale.saleDate);
    endOfSaleDay.setUTCHours(23, 59, 59, 999);
    if (expenseDate.getTime() <= endOfSaleDay.getTime()) {
      throw new BadRequestException(
        'Cannot add or modify a vehicle-specific expense dated on or before a finalized sale date. Reverse the sale first.',
      );
    }
  }

  private async validateBranchAndVehicle(
    branchId: string,
    scope: ExpenseScope,
    vehicleId?: string | null,
  ): Promise<{ branchOid: Types.ObjectId; vehicleOid?: Types.ObjectId }> {
    const branchOid = validateObjectId(branchId, 'branchId');
    const branch = await this.branchesService.findById(branchId);
    if (!branch || !branch.isActive) {
      throw new BadRequestException('Selected branch does not exist.');
    }

    if (scope === ExpenseScope.VEHICLE) {
      if (!vehicleId) {
        throw new BadRequestException(
          'Vehicle is required for vehicle-specific expenses.',
        );
      }
      const vehicleOid = validateObjectId(vehicleId, 'vehicleId');
      const vehicle = await this.vehicleModel.findById(vehicleOid).lean().exec();
      if (!vehicle) {
        throw new BadRequestException('Selected vehicle does not exist.');
      }
      if (vehicle.branchId.toString() !== branchOid.toString()) {
        throw new BadRequestException(
          'Selected vehicle does not belong to the selected branch.',
        );
      }
      return { branchOid, vehicleOid };
    }

    if (vehicleId) {
      throw new BadRequestException(
        'General expenses cannot be linked to a specific vehicle.',
      );
    }

    return { branchOid, vehicleOid: undefined };
  }

  private async validatePaidBy(
    paidBy?: string | null,
  ): Promise<Types.ObjectId | undefined> {
    if (!paidBy) return undefined;
    const paidByOid = validateObjectId(paidBy, 'paidBy');
    const user = await this.usersService.findById(paidBy);
    if (!user || !user.isActive) {
      throw new BadRequestException('Selected paidBy user does not exist.');
    }
    return paidByOid;
  }

  async create(dto: CreateExpenseDto, userId: Types.ObjectId) {
    const { branchOid, vehicleOid } = await this.validateBranchAndVehicle(
      dto.branchId,
      dto.scope,
      dto.vehicleId,
    );
    const expenseDate = new Date(dto.expenseDate);
    if (dto.scope === ExpenseScope.VEHICLE && vehicleOid) {
      await this.ensureNotLockedByFinalizedSale(vehicleOid, expenseDate);
    }
    const paidByOid = await this.validatePaidBy(dto.paidBy);

    const expense = new this.expenseModel({
      branchId: branchOid,
      scope: dto.scope,
      vehicleId: vehicleOid,
      category: dto.category,
      description: dto.description.trim(),
      amount: dto.amount,
      expenseDate: new Date(dto.expenseDate),
      paidBy: paidByOid,
      paymentMethod: dto.paymentMethod,
      notes: dto.notes?.trim() || undefined,
      receiptUrl: dto.receiptUrl?.trim() || undefined,
      createdBy: userId,
      updatedBy: userId,
    });

    const saved = await expense.save();
    return this.findOne((saved._id as Types.ObjectId).toString());
  }

  async findAll(query: QueryExpensesDto) {
    const filter: Record<string, unknown> = {};

    if (query.branchId && query.branchId !== 'all') {
      const branchOid = validateObjectId(query.branchId, 'branchId');
      const branch = await this.branchesService.findById(query.branchId);
      if (!branch || !branch.isActive) {
        throw new BadRequestException('Selected branch does not exist.');
      }
      filter.branchId = branchOid;
    }

    if (query.scope) {
      filter.scope = query.scope;
    }

    if (query.vehicleId) {
      filter.vehicleId = validateObjectId(query.vehicleId, 'vehicleId');
    }

    if (query.category) {
      filter.category = query.category;
    }

    if (query.paymentMethod) {
      filter.paymentMethod = query.paymentMethod;
    }

    if (query.paidBy) {
      filter.paidBy = validateObjectId(query.paidBy, 'paidBy');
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
      filter.expenseDate = dateFilter;
    }

    if (query.search?.trim()) {
      const escaped = query.search
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { description: { $regex: escaped, $options: 'i' } },
        { notes: { $regex: escaped, $options: 'i' } },
      ];
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const allowedSort = new Set(['expenseDate', 'amount', 'createdAt']);
    const sortBy =
      query.sortBy && allowedSort.has(query.sortBy)
        ? query.sortBy
        : 'expenseDate';
    const sortDir = query.sortOrder === 'asc' ? 1 : -1;

    const [items, total, sumResult] = await Promise.all([
      this.expenseModel
        .find(filter)
        .sort({ [sortBy]: sortDir, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('branchId', 'name code')
        .populate('vehicleId', 'registrationNumber make model manufacturingYear')
        .populate('paidBy', 'name email')
        .lean()
        .exec(),
      this.expenseModel.countDocuments(filter).exec(),
      this.expenseModel
        .aggregate<{ totalAmountPaise: number }>([
          { $match: filter },
          { $group: { _id: null, totalAmountPaise: { $sum: '$amount' } } },
        ])
        .exec(),
    ]);

    return {
      items,
      total,
      totalAmountPaise: sumResult[0]?.totalAmountPaise ?? 0,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async findOne(id: string) {
    const expenseOid = validateObjectId(id, 'expenseId');
    const expense = await this.expenseModel
      .findById(expenseOid)
      .populate('branchId', 'name code')
      .populate('vehicleId', 'registrationNumber make model manufacturingYear')
      .populate('paidBy', 'name email')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .lean()
      .exec();

    if (!expense) {
      throw new NotFoundException('Expense not found.');
    }

    return expense;
  }

  async update(id: string, dto: UpdateExpenseDto, userId: Types.ObjectId) {
    const expenseOid = validateObjectId(id, 'expenseId');
    const expense = await this.expenseModel.findById(expenseOid).exec();
    if (!expense) {
      throw new NotFoundException('Expense not found.');
    }

    const nextBranchId = dto.branchId ?? expense.branchId.toString();
    const nextScope = dto.scope ?? expense.scope;
    const nextVehicleId =
      dto.vehicleId !== undefined
        ? dto.vehicleId
        : nextScope === ExpenseScope.GENERAL
        ? null
        : expense.vehicleId?.toString();

    const changes: Record<string, { from: unknown; to: unknown }> = {};

    const { branchOid, vehicleOid } = await this.validateBranchAndVehicle(
      nextBranchId,
      nextScope,
      nextVehicleId,
    );

    if (expense.scope === ExpenseScope.VEHICLE && expense.vehicleId) {
      await this.ensureNotLockedByFinalizedSale(
        expense.vehicleId,
        expense.expenseDate,
      );
    }
    const nextExpenseDate =
      dto.expenseDate !== undefined
        ? new Date(dto.expenseDate)
        : expense.expenseDate;
    if (nextScope === ExpenseScope.VEHICLE && vehicleOid) {
      await this.ensureNotLockedByFinalizedSale(vehicleOid, nextExpenseDate);
    }

    if (expense.branchId.toString() !== branchOid.toString()) {
      changes.branchId = {
        from: expense.branchId.toString(),
        to: branchOid.toString(),
      };
    }
    if (expense.scope !== nextScope) {
      changes.scope = { from: expense.scope, to: nextScope };
    }
    if ((expense.vehicleId?.toString() ?? null) !== (vehicleOid?.toString() ?? null)) {
      changes.vehicleId = {
        from: expense.vehicleId?.toString() ?? null,
        to: vehicleOid?.toString() ?? null,
      };
    }

    expense.branchId = branchOid;
    expense.scope = nextScope;
    expense.vehicleId = vehicleOid;

    if (dto.paidBy !== undefined) {
      const nextPaidBy = await this.validatePaidBy(dto.paidBy);
      if ((expense.paidBy?.toString() ?? null) !== (nextPaidBy?.toString() ?? null)) {
        changes.paidBy = {
          from: expense.paidBy?.toString() ?? null,
          to: nextPaidBy?.toString() ?? null,
        };
      }
      expense.paidBy = nextPaidBy;
    }
    if (dto.category !== undefined && dto.category !== expense.category) {
      changes.category = { from: expense.category, to: dto.category };
      expense.category = dto.category;
    }
    if (dto.description !== undefined && dto.description.trim() !== expense.description) {
      changes.description = {
        from: expense.description,
        to: dto.description.trim(),
      };
      expense.description = dto.description.trim();
    }
    if (dto.amount !== undefined && dto.amount !== expense.amount) {
      changes.amount = { from: expense.amount, to: dto.amount };
      expense.amount = dto.amount;
    }
    if (dto.expenseDate !== undefined) {
      const nextDate = new Date(dto.expenseDate);
      if (expense.expenseDate.getTime() !== nextDate.getTime()) {
        changes.expenseDate = { from: expense.expenseDate, to: nextDate };
      }
      expense.expenseDate = nextDate;
    }
    if (dto.paymentMethod !== undefined && dto.paymentMethod !== expense.paymentMethod) {
      changes.paymentMethod = {
        from: expense.paymentMethod,
        to: dto.paymentMethod,
      };
      expense.paymentMethod = dto.paymentMethod;
    }
    if (dto.notes !== undefined) {
      expense.notes = dto.notes.trim() || undefined;
    }
    if (dto.receiptUrl !== undefined) {
      expense.receiptUrl = dto.receiptUrl.trim() || undefined;
    }

    expense.updatedBy = userId;
    await expense.save();

    await this.auditService.log({
      entityType: AuditEntityType.EXPENSE,
      entityId: expense._id as Types.ObjectId,
      action: AuditAction.UPDATE,
      changes,
      performedBy: userId,
    });

    return this.findOne(id);
  }
}
