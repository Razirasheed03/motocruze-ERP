import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  Vehicle,
  VehicleDocument,
  VehicleStatus,
} from '../vehicles/schemas/vehicle.schema';
import { Purchase, PurchaseDocument } from '../purchases/schemas/purchase.schema';
import {
  Expense,
  ExpenseDocument,
  ExpenseScope,
} from '../expenses/schemas/expense.schema';
import { Sale, SaleDocument, SaleStatus } from '../sales/schemas/sale.schema';
import {
  ProfitAllocation,
  ProfitAllocationDocument,
  ProfitAllocationStatus,
} from '../profit-allocations/schemas/profit-allocation.schema';
import { BranchesService } from '../branches/branches.service';
import { validateObjectId } from '../common/utils/object-id.util';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Vehicle.name)
    private readonly vehicleModel: Model<VehicleDocument>,
    @InjectModel(Purchase.name)
    private readonly purchaseModel: Model<PurchaseDocument>,
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
    @InjectModel(Sale.name)
    private readonly saleModel: Model<SaleDocument>,
    @InjectModel(ProfitAllocation.name)
    private readonly allocationModel: Model<ProfitAllocationDocument>,
    private readonly branchesService: BranchesService,
  ) {}

  async getSummary(branchId?: string) {
    const branchFilter: Record<string, unknown> = {};

    if (branchId && branchId !== 'all') {
      const branchOid = validateObjectId(branchId, 'branchId');
      const branch = await this.branchesService.findById(branchId);
      if (!branch || !branch.isActive) {
        throw new BadRequestException('Selected branch does not exist.');
      }
      branchFilter.branchId = branchOid;
    }

    const [
      availableVehicles,
      totalVehicles,
      purchaseAgg,
      vehicleExpenseAgg,
      salesAgg,
      pendingAllocAgg,
      recentPurchases,
      recentExpenses,
      recentSales,
    ] = await Promise.all([
      this.vehicleModel
        .countDocuments({
          ...branchFilter,
          status: VehicleStatus.AVAILABLE,
        })
        .exec(),
      this.vehicleModel.countDocuments(branchFilter).exec(),
      this.purchaseModel
        .aggregate<{ total: number }>([
          { $match: branchFilter },
          { $group: { _id: null, total: { $sum: '$purchasePrice' } } },
        ])
        .exec(),
      this.expenseModel
        .aggregate<{ total: number }>([
          { $match: { ...branchFilter, scope: ExpenseScope.VEHICLE } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ])
        .exec(),
      this.saleModel
        .aggregate<{
          totalSales: number;
          totalSaleRevenuePaise: number;
          totalRealizedProfitPaise: number;
          totalVehicleLossesPaise: number;
        }>([
          { $match: { ...branchFilter, status: SaleStatus.FINALIZED } },
          {
            $group: {
              _id: null,
              totalSales: { $sum: 1 },
              totalSaleRevenuePaise: { $sum: '$salePrice' },
              totalRealizedProfitPaise: {
                $sum: {
                  $cond: [
                    { $gt: ['$snapshot.profitPaise', 0] },
                    '$snapshot.profitPaise',
                    0,
                  ],
                },
              },
              totalVehicleLossesPaise: {
                $sum: {
                  $cond: [
                    { $lt: ['$snapshot.profitPaise', 0] },
                    { $abs: '$snapshot.profitPaise' },
                    0,
                  ],
                },
              },
            },
          },
        ])
        .exec(),
      this.allocationModel
        .aggregate<{ total: number }>([
          {
            $match: {
              ...branchFilter,
              status: {
                $in: [
                  ProfitAllocationStatus.PENDING,
                  ProfitAllocationStatus.PARTIALLY_SETTLED,
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              total: {
                $sum: {
                  $subtract: [
                    '$amountPaise',
                    { $ifNull: ['$settledAmountPaise', 0] },
                  ],
                },
              },
            },
          },
        ])
        .exec(),
      this.purchaseModel
        .find(branchFilter)
        .sort({ purchaseDate: -1, createdAt: -1 })
        .limit(5)
        .populate('branchId', 'name code')
        .populate('vehicleId', 'registrationNumber make model manufacturingYear')
        .lean()
        .exec(),
      this.expenseModel
        .find(branchFilter)
        .sort({ expenseDate: -1, createdAt: -1 })
        .limit(5)
        .populate('branchId', 'name code')
        .populate('vehicleId', 'registrationNumber make model')
        .populate('paidBy', 'name')
        .lean()
        .exec(),
      this.saleModel
        .find({ ...branchFilter, status: SaleStatus.FINALIZED })
        .sort({ saleDate: -1, createdAt: -1 })
        .limit(5)
        .populate('branchId', 'name code')
        .populate('vehicleId', 'registrationNumber make model manufacturingYear')
        .lean()
        .exec(),
    ]);

    const salesStats = salesAgg[0];

    return {
      availableVehicles,
      totalVehicles,
      totalPurchaseInvestmentPaise: purchaseAgg[0]?.total ?? 0,
      totalVehicleExpensesPaise: vehicleExpenseAgg[0]?.total ?? 0,
      totalSales: salesStats?.totalSales ?? 0,
      totalSaleRevenuePaise: salesStats?.totalSaleRevenuePaise ?? 0,
      totalRealizedProfitPaise: salesStats?.totalRealizedProfitPaise ?? 0,
      totalVehicleLossesPaise: salesStats?.totalVehicleLossesPaise ?? 0,
      pendingProfitAllocationsPaise: pendingAllocAgg[0]?.total ?? 0,
      recentPurchases,
      recentExpenses,
      recentSales,
    };
  }
}
