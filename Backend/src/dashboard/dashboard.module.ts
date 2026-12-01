import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { Vehicle, VehicleSchema } from '../vehicles/schemas/vehicle.schema';
import { Purchase, PurchaseSchema } from '../purchases/schemas/purchase.schema';
import { Expense, ExpenseSchema } from '../expenses/schemas/expense.schema';
import { Sale, SaleSchema } from '../sales/schemas/sale.schema';
import {
  ProfitAllocation,
  ProfitAllocationSchema,
} from '../profit-allocations/schemas/profit-allocation.schema';
import { BranchesModule } from '../branches/branches.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Vehicle.name, schema: VehicleSchema },
      { name: Purchase.name, schema: PurchaseSchema },
      { name: Expense.name, schema: ExpenseSchema },
      { name: Sale.name, schema: SaleSchema },
      { name: ProfitAllocation.name, schema: ProfitAllocationSchema },
    ]),
    BranchesModule,
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
