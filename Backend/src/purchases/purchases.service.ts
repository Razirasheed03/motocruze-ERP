import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import {
  OwnershipTransferStatus,
  Purchase,
  PurchaseDocument,
} from './schemas/purchase.schema';
import {
  Vehicle,
  VehicleDocument,
  VehicleStatus,
  normalizeRegistrationNumber,
} from '../vehicles/schemas/vehicle.schema';
import {
  Expense,
  ExpenseDocument,
  ExpenseScope,
} from '../expenses/schemas/expense.schema';
import { BranchesService } from '../branches/branches.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, AuditEntityType } from '../audit/schemas/audit-log.schema';
import { CreatePurchaseDto } from './dto/create-purchase.dto';
import { UpdatePurchaseDto } from './dto/update-purchase.dto';
import { QueryPurchasesDto } from './dto/query-purchases.dto';
import { validateObjectId } from '../common/utils/object-id.util';

@Injectable()
export class PurchasesService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Purchase.name)
    private readonly purchaseModel: Model<PurchaseDocument>,
    @InjectModel(Vehicle.name)
    private readonly vehicleModel: Model<VehicleDocument>,
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
    private readonly branchesService: BranchesService,
    private readonly auditService: AuditService,
  ) {}

  private isTransactionNotSupportedError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const err = error as { code?: number; message?: string };
    return (
      err.code === 20 ||
      Boolean(err.message?.includes('Transaction numbers are only allowed on a replica set'))
    );
  }

  private async persistPurchaseAndVehicle(
    dto: CreatePurchaseDto,
    branchOid: Types.ObjectId,
    userId: Types.ObjectId,
    session?: ClientSession,
  ): Promise<{ purchaseId: Types.ObjectId; vehicleId: Types.ObjectId }> {
    const vehicleDoc = new this.vehicleModel({
      branchId: branchOid,
      registrationNumber: dto.vehicle.registrationNumber,
      make: dto.vehicle.make.trim(),
      model: dto.vehicle.model.trim(),
      variant: dto.vehicle.variant?.trim() || undefined,
      manufacturingYear: dto.vehicle.manufacturingYear,
      fuelType: dto.vehicle.fuelType,
      transmission: dto.vehicle.transmission,
      color: dto.vehicle.color?.trim() || undefined,
      odometer: dto.vehicle.odometer,
      ownershipCount: dto.vehicle.ownershipCount,
      chassisNumber: dto.vehicle.chassisNumber?.trim().toUpperCase() || undefined,
      engineNumber: dto.vehicle.engineNumber?.trim().toUpperCase() || undefined,
      description: dto.vehicle.description?.trim() || undefined,
      imageUrl: dto.vehicle.imageUrl?.trim() || undefined,
      status: dto.vehicle.status ?? VehicleStatus.AVAILABLE,
      createdBy: userId,
      updatedBy: userId,
    });

    const savedVehicle = await vehicleDoc.save({ session });
    let savedPurchase: PurchaseDocument | undefined;

    try {
      const purchaseDoc = new this.purchaseModel({
        branchId: branchOid,
        vehicleId: savedVehicle._id,
        purchaseDate: new Date(dto.purchaseDate),
        purchasePrice: dto.purchasePrice,
        sellerName: dto.sellerName.trim(),
        sellerPhone: dto.sellerPhone?.trim() || undefined,
        sellerAddress: dto.sellerAddress?.trim() || undefined,
        sellerNotes: dto.sellerNotes?.trim() || undefined,
        ownershipTransferStatus:
          dto.ownershipTransferStatus ?? OwnershipTransferStatus.PENDING,
        notes: dto.notes?.trim() || undefined,
        createdBy: userId,
        updatedBy: userId,
      });

      savedPurchase = await purchaseDoc.save({ session });

      savedVehicle.purchaseId = savedPurchase._id as Types.ObjectId;
      await savedVehicle.save({ session });

      return {
        purchaseId: savedPurchase._id as Types.ObjectId,
        vehicleId: savedVehicle._id as Types.ObjectId,
      };
    } catch (err) {
      if (!session) {
        // Safe rollback for standalone MongoDB without transactions
        if (savedPurchase) {
          await this.purchaseModel.deleteOne({ _id: savedPurchase._id }).exec();
        }
        await this.vehicleModel.deleteOne({ _id: savedVehicle._id }).exec();
      }
      throw err;
    }
  }

  async create(dto: CreatePurchaseDto, userId: Types.ObjectId) {
    const branchOid = validateObjectId(dto.branchId, 'branchId');
    const branch = await this.branchesService.findById(dto.branchId);
    if (!branch || !branch.isActive) {
      throw new BadRequestException('Selected branch does not exist.');
    }

    const normalizedReg = normalizeRegistrationNumber(
      dto.vehicle.registrationNumber,
    );
    const existingActiveVehicle = await this.vehicleModel
      .findOne({
        registrationNumber: normalizedReg,
        status: { $in: [VehicleStatus.AVAILABLE, VehicleStatus.RESERVED] },
      })
      .select('_id')
      .lean()
      .exec();

    if (existingActiveVehicle) {
      throw new BadRequestException(
        `An active vehicle with registration number ${normalizedReg} already exists.`,
      );
    }

    let createdIds: { purchaseId: Types.ObjectId; vehicleId: Types.ObjectId } | undefined;

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        createdIds = await this.persistPurchaseAndVehicle(
          dto,
          branchOid,
          userId,
          session,
        );
      });
    } catch (error) {
      if (this.isTransactionNotSupportedError(error)) {
        createdIds = await this.persistPurchaseAndVehicle(dto, branchOid, userId);
      } else {
        throw error;
      }
    } finally {
      await session.endSession();
    }

    if (!createdIds) {
      throw new BadRequestException('Failed to create purchase.');
    }

    return this.findOne(createdIds.purchaseId.toString());
  }

  async findAll(query: QueryPurchasesDto) {
    const filter: Record<string, unknown> = {};

    if (query.branchId && query.branchId !== 'all') {
      const branchOid = validateObjectId(query.branchId, 'branchId');
      const branch = await this.branchesService.findById(query.branchId);
      if (!branch || !branch.isActive) {
        throw new BadRequestException('Selected branch does not exist.');
      }
      filter.branchId = branchOid;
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
      filter.purchaseDate = dateFilter;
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
      filter.$or = [
        { sellerName: { $regex: escaped, $options: 'i' } },
        { vehicleId: { $in: vehicleIds } },
      ];
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const allowedSort = new Set(['purchaseDate', 'purchasePrice', 'createdAt']);
    const sortBy =
      query.sortBy && allowedSort.has(query.sortBy)
        ? query.sortBy
        : 'purchaseDate';
    const sortDir = query.sortOrder === 'asc' ? 1 : -1;

    const [items, total] = await Promise.all([
      this.purchaseModel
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
      this.purchaseModel.countDocuments(filter).exec(),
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
    const purchaseOid = validateObjectId(id, 'purchaseId');
    const purchase = await this.purchaseModel
      .findById(purchaseOid)
      .populate('branchId', 'name code')
      .populate('vehicleId')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .lean()
      .exec();

    if (!purchase) {
      throw new NotFoundException('Purchase not found.');
    }

    return purchase;
  }

  async update(id: string, dto: UpdatePurchaseDto, userId: Types.ObjectId) {
    const purchaseOid = validateObjectId(id, 'purchaseId');
    const purchase = await this.purchaseModel.findById(purchaseOid).exec();
    if (!purchase) {
      throw new NotFoundException('Purchase not found.');
    }

    const changes: Record<string, { from: unknown; to: unknown }> = {};

    if (dto.branchId || dto.purchasePrice !== undefined) {
      const associatedVehicle = await this.vehicleModel
        .findById(purchase.vehicleId)
        .exec();
      if (associatedVehicle && associatedVehicle.status === VehicleStatus.SOLD) {
        throw new BadRequestException(
          'Cannot modify branch or purchase price of a vehicle that is already sold.',
        );
      }
    }

    if (dto.branchId && dto.branchId !== purchase.branchId.toString()) {
      const branchOid = validateObjectId(dto.branchId, 'branchId');
      const branch = await this.branchesService.findById(dto.branchId);
      if (!branch || !branch.isActive) {
        throw new BadRequestException('Selected branch does not exist.');
      }

      const linkedExpenses = await this.expenseModel
        .countDocuments({
          vehicleId: purchase.vehicleId,
          scope: ExpenseScope.VEHICLE,
        })
        .exec();

      if (linkedExpenses > 0) {
        throw new BadRequestException(
          'Cannot change branch because the associated vehicle already has vehicle-specific expenses.',
        );
      }

      changes.branchId = {
        from: purchase.branchId.toString(),
        to: branchOid.toString(),
      };
      purchase.branchId = branchOid;
      await this.vehicleModel
        .updateOne(
          { _id: purchase.vehicleId },
          { $set: { branchId: branchOid, updatedBy: userId } },
        )
        .exec();
    }

    if (dto.purchaseDate !== undefined) {
      const nextDate = new Date(dto.purchaseDate);
      if (purchase.purchaseDate.getTime() !== nextDate.getTime()) {
        changes.purchaseDate = { from: purchase.purchaseDate, to: nextDate };
      }
      purchase.purchaseDate = nextDate;
    }
    if (dto.purchasePrice !== undefined && dto.purchasePrice !== purchase.purchasePrice) {
      changes.purchasePrice = {
        from: purchase.purchasePrice,
        to: dto.purchasePrice,
      };
      purchase.purchasePrice = dto.purchasePrice;
    }
    if (dto.sellerName !== undefined && dto.sellerName.trim() !== purchase.sellerName) {
      changes.sellerName = {
        from: purchase.sellerName,
        to: dto.sellerName.trim(),
      };
      purchase.sellerName = dto.sellerName.trim();
    }
    if (dto.sellerPhone !== undefined) {
      const nextPhone = dto.sellerPhone.trim() || undefined;
      if (nextPhone !== purchase.sellerPhone) {
        changes.sellerPhone = { from: purchase.sellerPhone, to: nextPhone };
      }
      purchase.sellerPhone = nextPhone;
    }
    if (dto.sellerAddress !== undefined) {
      const nextAddr = dto.sellerAddress.trim() || undefined;
      if (nextAddr !== purchase.sellerAddress) {
        changes.sellerAddress = { from: purchase.sellerAddress, to: nextAddr };
      }
      purchase.sellerAddress = nextAddr;
    }
    if (dto.sellerNotes !== undefined) {
      purchase.sellerNotes = dto.sellerNotes.trim() || undefined;
    }
    if (
      dto.ownershipTransferStatus !== undefined &&
      dto.ownershipTransferStatus !== purchase.ownershipTransferStatus
    ) {
      changes.ownershipTransferStatus = {
        from: purchase.ownershipTransferStatus,
        to: dto.ownershipTransferStatus,
      };
      purchase.ownershipTransferStatus = dto.ownershipTransferStatus;
    }
    if (dto.notes !== undefined) {
      purchase.notes = dto.notes.trim() || undefined;
    }

    purchase.updatedBy = userId;
    await purchase.save();

    await this.auditService.log({
      entityType: AuditEntityType.PURCHASE,
      entityId: purchase._id as Types.ObjectId,
      action: AuditAction.UPDATE,
      changes,
      performedBy: userId,
    });

    return this.findOne(id);
  }

  async remove(id: string, userId: Types.ObjectId) {
    const purchaseOid = validateObjectId(id, 'purchaseId');
    const purchase = await this.purchaseModel.findById(purchaseOid).exec();
    if (!purchase) {
      throw new NotFoundException('Purchase not found.');
    }

    const [expenseCount, vehicle] = await Promise.all([
      this.expenseModel
        .countDocuments({ vehicleId: purchase.vehicleId })
        .exec(),
      this.vehicleModel.findById(purchase.vehicleId).exec(),
    ]);

    if (expenseCount > 0) {
      throw new BadRequestException(
        'Cannot delete purchase because the vehicle has recorded expenses.',
      );
    }

    if (vehicle && vehicle.status !== VehicleStatus.AVAILABLE) {
      throw new BadRequestException(
        `Cannot delete purchase while vehicle status is ${vehicle.status}.`,
      );
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.purchaseModel.deleteOne({ _id: purchase._id }, { session });
        await this.vehicleModel.deleteOne({ _id: purchase.vehicleId }, { session });
      });
    } catch (error) {
      if (this.isTransactionNotSupportedError(error)) {
        await this.purchaseModel.deleteOne({ _id: purchase._id }).exec();
        await this.vehicleModel.deleteOne({ _id: purchase.vehicleId }).exec();
      } else {
        throw error;
      }
    } finally {
      await session.endSession();
    }

    await this.auditService.log({
      entityType: AuditEntityType.PURCHASE,
      entityId: purchase._id as Types.ObjectId,
      action: AuditAction.DELETE,
      changes: {
        purchasePrice: { from: purchase.purchasePrice, to: null },
        vehicleId: { from: purchase.vehicleId.toString(), to: null },
      },
      performedBy: userId,
    });

    return { message: 'Purchase and associated vehicle deleted.' };
  }
}
