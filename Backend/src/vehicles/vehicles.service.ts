import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Vehicle,
  VehicleDocument,
  VehicleStatus,
  normalizeRegistrationNumber,
} from './schemas/vehicle.schema';
import {
  Expense,
  ExpenseDocument,
  ExpenseScope,
} from '../expenses/schemas/expense.schema';
import { Purchase, PurchaseDocument } from '../purchases/schemas/purchase.schema';
import { BranchesService } from '../branches/branches.service';
import { QueryVehiclesDto } from './dto/query-vehicles.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { UpdateVehicleStatusDto } from './dto/update-vehicle-status.dto';
import { validateObjectId } from '../common/utils/object-id.util';

@Injectable()
export class VehiclesService {
  constructor(
    @InjectModel(Vehicle.name) private readonly vehicleModel: Model<VehicleDocument>,
    @InjectModel(Expense.name) private readonly expenseModel: Model<ExpenseDocument>,
    @InjectModel(Purchase.name) private readonly purchaseModel: Model<PurchaseDocument>,
    private readonly branchesService: BranchesService,
  ) {}

  async findAll(query: QueryVehiclesDto) {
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

    if (query.fuelType) {
      filter.fuelType = query.fuelType;
    }

    if (query.manufacturingYear) {
      filter.manufacturingYear = query.manufacturingYear;
    }

    if (query.search?.trim()) {
      const raw = query.search.trim();
      const escaped = raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const normalizedReg = normalizeRegistrationNumber(raw).replace(
        /[.*+?^${}()|[\]\\]/g,
        '\\$&',
      );
      const orConditions: Record<string, unknown>[] = [
        { registrationNumber: { $regex: normalizedReg, $options: 'i' } },
        { make: { $regex: escaped, $options: 'i' } },
        { model: { $regex: escaped, $options: 'i' } },
      ];
      const maybeYear = Number(raw);
      if (Number.isInteger(maybeYear) && maybeYear >= 1950 && maybeYear <= 2100) {
        orConditions.push({ manufacturingYear: maybeYear });
      }
      filter.$or = orConditions;
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const allowedSortFields = new Set([
      'createdAt',
      'manufacturingYear',
      'odometer',
      'registrationNumber',
    ]);
    const sortBy =
      query.sortBy && allowedSortFields.has(query.sortBy)
        ? query.sortBy
        : 'createdAt';
    const sortDir = query.sortOrder === 'asc' ? 1 : -1;

    const [items, total] = await Promise.all([
      this.vehicleModel
        .find(filter)
        .sort({ [sortBy]: sortDir })
        .skip(skip)
        .limit(limit)
        .populate('branchId', 'name code')
        .populate('purchaseId', 'purchaseDate purchasePrice sellerName')
        .lean()
        .exec(),
      this.vehicleModel.countDocuments(filter).exec(),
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
    const vehicleOid = validateObjectId(id, 'vehicleId');

    const vehicle = await this.vehicleModel
      .findById(vehicleOid)
      .populate('branchId', 'name code')
      .populate('purchaseId')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .lean()
      .exec();

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found.');
    }

    const [expenses, expenseAgg] = await Promise.all([
      this.expenseModel
        .find({ vehicleId: vehicleOid, scope: ExpenseScope.VEHICLE })
        .sort({ expenseDate: -1, createdAt: -1 })
        .populate('paidBy', 'name email')
        .populate('createdBy', 'name email')
        .lean()
        .exec(),
      this.expenseModel
        .aggregate<{ total: number }>([
          { $match: { vehicleId: vehicleOid, scope: ExpenseScope.VEHICLE } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ])
        .exec(),
    ]);

    const totalExpensesPaise = expenseAgg[0]?.total ?? 0;
    const purchaseRecord = vehicle.purchaseId as unknown as {
      purchasePrice?: number;
    } | null;
    const purchasePricePaise = purchaseRecord?.purchasePrice ?? 0;
    const totalRecordedInvestmentPaise = purchasePricePaise + totalExpensesPaise;

    return {
      vehicle,
      expenses,
      totalExpensesPaise,
      purchasePricePaise,
      totalRecordedInvestmentPaise,
    };
  }

  async findByIdRaw(id: string): Promise<VehicleDocument> {
    const oid = validateObjectId(id, 'vehicleId');
    const vehicle = await this.vehicleModel.findById(oid).exec();
    if (!vehicle) {
      throw new NotFoundException('Vehicle not found.');
    }
    return vehicle;
  }

  async update(id: string, dto: UpdateVehicleDto, userId: Types.ObjectId) {
    const vehicle = await this.findByIdRaw(id);

    if (dto.branchId && dto.branchId !== vehicle.branchId.toString()) {
      if (vehicle.status === VehicleStatus.SOLD) {
        throw new BadRequestException(
          'Cannot change branch of a vehicle that is already sold.',
        );
      }
      const branchOid = validateObjectId(dto.branchId, 'branchId');
      const branch = await this.branchesService.findById(dto.branchId);
      if (!branch || !branch.isActive) {
        throw new BadRequestException('Selected branch does not exist.');
      }
      const existingExpenses = await this.expenseModel
        .countDocuments({ vehicleId: vehicle._id, scope: ExpenseScope.VEHICLE })
        .exec();
      if (existingExpenses > 0) {
        throw new BadRequestException(
          'Cannot change branch for a vehicle that already has vehicle-specific expenses.',
        );
      }
      vehicle.branchId = branchOid;
      if (vehicle.purchaseId) {
        await this.purchaseModel
          .updateOne(
            { _id: vehicle.purchaseId },
            { $set: { branchId: branchOid, updatedBy: userId } },
          )
          .exec();
      }
    }

    if (dto.registrationNumber !== undefined) {
      vehicle.registrationNumber = dto.registrationNumber;
    }
    if (dto.make !== undefined) vehicle.make = dto.make.trim();
    if (dto.model !== undefined) vehicle.set('model', dto.model.trim());
    if (dto.variant !== undefined) vehicle.variant = dto.variant.trim() || undefined;
    if (dto.manufacturingYear !== undefined) {
      vehicle.manufacturingYear = dto.manufacturingYear;
    }
    if (dto.fuelType !== undefined) vehicle.fuelType = dto.fuelType;
    if (dto.transmission !== undefined) vehicle.transmission = dto.transmission;
    if (dto.color !== undefined) vehicle.color = dto.color.trim() || undefined;
    if (dto.odometer !== undefined) vehicle.odometer = dto.odometer;
    if (dto.ownershipCount !== undefined) {
      vehicle.ownershipCount = dto.ownershipCount;
    }
    if (dto.chassisNumber !== undefined) {
      vehicle.chassisNumber = dto.chassisNumber.trim().toUpperCase() || undefined;
    }
    if (dto.engineNumber !== undefined) {
      vehicle.engineNumber = dto.engineNumber.trim().toUpperCase() || undefined;
    }
    if (dto.description !== undefined) {
      vehicle.description = dto.description.trim() || undefined;
    }

    vehicle.updatedBy = userId;
    await vehicle.save();

    return this.vehicleModel
      .findById(vehicle._id)
      .populate('branchId', 'name code')
      .populate('purchaseId', 'purchaseDate purchasePrice sellerName')
      .lean()
      .exec();
  }

  async updateStatus(
    id: string,
    dto: UpdateVehicleStatusDto,
    userId: Types.ObjectId,
  ) {
    const vehicle = await this.findByIdRaw(id);
    vehicle.status = dto.status;
    vehicle.updatedBy = userId;
    await vehicle.save();

    return this.vehicleModel
      .findById(vehicle._id)
      .populate('branchId', 'name code')
      .lean()
      .exec();
  }
}
