import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Vehicle, VehicleDocument } from '../vehicles/schemas/vehicle.schema';
import {
  Purchase,
  PurchaseDocument,
} from '../purchases/schemas/purchase.schema';
import { Sale, SaleDocument } from '../sales/schemas/sale.schema';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class SearchService {
  constructor(
    @InjectModel(Vehicle.name)
    private readonly vehicleModel: Model<VehicleDocument>,
    @InjectModel(Purchase.name)
    private readonly purchaseModel: Model<PurchaseDocument>,
    @InjectModel(Sale.name)
    private readonly saleModel: Model<SaleDocument>,
  ) {}

  async searchAll(query: string, branchId?: string) {
    const trimmed = query.trim();
    if (!trimmed) {
      return { vehicles: [], purchases: [], sales: [] };
    }

    const regex = new RegExp(escapeRegex(trimmed), 'i');
    const branchFilter: Record<string, unknown> =
      branchId && Types.ObjectId.isValid(branchId)
        ? { branchId: new Types.ObjectId(branchId) }
        : {};

    const [vehicles, purchases, sales] = await Promise.all([
      this.vehicleModel
        .find({
          ...branchFilter,
          $or: [
            { registrationNumber: regex },
            { make: regex },
            { model: regex },
            { chassisNumber: regex },
          ],
        })
        .select('registrationNumber make model manufacturingYear status branchId')
        .populate('branchId', 'name code')
        .sort({ updatedAt: -1 })
        .limit(6)
        .lean()
        .exec(),

      this.purchaseModel
        .find({
          ...branchFilter,
          $or: [{ sellerName: regex }, { sellerPhone: regex }],
        })
        .select('sellerName sellerPhone purchasePrice purchaseDate vehicleId branchId')
        .populate('vehicleId', 'registrationNumber make model')
        .populate('branchId', 'name code')
        .sort({ purchaseDate: -1 })
        .limit(6)
        .lean()
        .exec(),

      this.saleModel
        .find({
          ...branchFilter,
          $or: [{ buyerName: regex }, { buyerPhone: regex }],
        })
        .select('buyerName buyerPhone salePrice saleDate status vehicleId branchId')
        .populate('vehicleId', 'registrationNumber make model')
        .populate('branchId', 'name code')
        .sort({ saleDate: -1 })
        .limit(6)
        .lean()
        .exec(),
    ]);

    return { vehicles, purchases, sales };
  }
}
