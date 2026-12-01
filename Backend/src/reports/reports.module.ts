import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { Sale, SaleSchema } from '../sales/schemas/sale.schema';
import {
  ProfitAllocation,
  ProfitAllocationSchema,
} from '../profit-allocations/schemas/profit-allocation.schema';
import { BranchesModule } from '../branches/branches.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Sale.name, schema: SaleSchema },
      { name: ProfitAllocation.name, schema: ProfitAllocationSchema },
    ]),
    BranchesModule,
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
