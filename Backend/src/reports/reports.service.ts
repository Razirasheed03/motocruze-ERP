import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Sale, SaleDocument, SaleStatus } from '../sales/schemas/sale.schema';
import {
  ProfitAllocation,
  ProfitAllocationDocument,
  ProfitAllocationStatus,
  RecipientType,
} from '../profit-allocations/schemas/profit-allocation.schema';
import { BranchesService } from '../branches/branches.service';
import { validateObjectId } from '../common/utils/object-id.util';

@Injectable()
export class ReportsService {
  constructor(
    @InjectModel(Sale.name)
    private readonly saleModel: Model<SaleDocument>,
    @InjectModel(ProfitAllocation.name)
    private readonly allocationModel: Model<ProfitAllocationDocument>,
    private readonly branchesService: BranchesService,
  ) {}

  async getSalesSummary(params: {
    branchId?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const match: Record<string, unknown> = { status: SaleStatus.FINALIZED };

    if (params.branchId && params.branchId !== 'all') {
      const branchOid = validateObjectId(params.branchId, 'branchId');
      const branch = await this.branchesService.findById(params.branchId);
      if (!branch || !branch.isActive) {
        throw new BadRequestException('Selected branch does not exist.');
      }
      match.branchId = branchOid;
    }

    if (params.startDate || params.endDate) {
      const dateFilter: Record<string, Date> = {};
      if (params.startDate) {
        dateFilter.$gte = new Date(params.startDate);
      }
      if (params.endDate) {
        const end = new Date(params.endDate);
        end.setUTCHours(23, 59, 59, 999);
        dateFilter.$lte = end;
      }
      match.saleDate = dateFilter;
    }

    const [salesAgg, finalizedSales] = await Promise.all([
      this.saleModel
        .aggregate<{
          salesCount: number;
          totalSaleRevenuePaise: number;
          totalInvestmentPaise: number;
          totalRealizedProfitPaise: number;
          totalLossesPaise: number;
        }>([
          { $match: match },
          {
            $group: {
              _id: null,
              salesCount: { $sum: 1 },
              totalSaleRevenuePaise: { $sum: '$salePrice' },
              totalInvestmentPaise: {
                $sum: { $ifNull: ['$snapshot.totalInvestmentPaise', 0] },
              },
              totalRealizedProfitPaise: {
                $sum: {
                  $cond: [
                    { $gt: ['$snapshot.profitPaise', 0] },
                    '$snapshot.profitPaise',
                    0,
                  ],
                },
              },
              totalLossesPaise: {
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
      this.saleModel.find(match).select('_id').lean().exec(),
    ]);

    const saleIds = finalizedSales.map((s) => s._id as Types.ObjectId);

    let raziAllocatedPaise = 0;
    let nadeemAllocatedPaise = 0;
    let companyAllocatedPaise = 0;

    if (saleIds.length > 0) {
      const allocAgg = await this.allocationModel
        .aggregate<{ _id: RecipientType; total: number }>([
          {
            $match: {
              saleId: { $in: saleIds },
              status: { $ne: ProfitAllocationStatus.REVERSED },
            },
          },
          {
            $group: {
              _id: '$recipientType',
              total: { $sum: '$amountPaise' },
            },
          },
        ])
        .exec();

      for (const row of allocAgg) {
        if (row._id === RecipientType.RAZI) raziAllocatedPaise = row.total;
        else if (row._id === RecipientType.NADEEM)
          nadeemAllocatedPaise = row.total;
        else if (row._id === RecipientType.COMPANY)
          companyAllocatedPaise = row.total;
      }
    }

    const summary = salesAgg[0];

    return {
      salesCount: summary?.salesCount ?? 0,
      totalSaleRevenuePaise: summary?.totalSaleRevenuePaise ?? 0,
      totalInvestmentPaise: summary?.totalInvestmentPaise ?? 0,
      totalRealizedProfitPaise: summary?.totalRealizedProfitPaise ?? 0,
      totalLossesPaise: summary?.totalLossesPaise ?? 0,
      raziAllocatedPaise,
      nadeemAllocatedPaise,
      companyAllocatedPaise,
    };
  }
}
