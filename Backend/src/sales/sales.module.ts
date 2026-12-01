import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';
import { Sale, SaleSchema } from './schemas/sale.schema';
import { Vehicle, VehicleSchema } from '../vehicles/schemas/vehicle.schema';
import { Purchase, PurchaseSchema } from '../purchases/schemas/purchase.schema';
import { Expense, ExpenseSchema } from '../expenses/schemas/expense.schema';
import {
  ProfitAllocation,
  ProfitAllocationSchema,
} from '../profit-allocations/schemas/profit-allocation.schema';
import { ProfitRulesModule } from '../profit-rules/profit-rules.module';
import { BranchesModule } from '../branches/branches.module';
import { UsersModule } from '../users/users.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Sale.name, schema: SaleSchema },
      { name: Vehicle.name, schema: VehicleSchema },
      { name: Purchase.name, schema: PurchaseSchema },
      { name: Expense.name, schema: ExpenseSchema },
      { name: ProfitAllocation.name, schema: ProfitAllocationSchema },
    ]),
    ProfitRulesModule,
    BranchesModule,
    UsersModule,
    AuditModule,
  ],
  controllers: [SalesController],
  providers: [SalesService],
  exports: [SalesService, MongooseModule],
})
export class SalesModule {}
