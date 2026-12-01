import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { VehiclesController } from './vehicles.controller';
import { VehiclesService } from './vehicles.service';
import { Vehicle, VehicleSchema } from './schemas/vehicle.schema';
import { Expense, ExpenseSchema } from '../expenses/schemas/expense.schema';
import { Purchase, PurchaseSchema } from '../purchases/schemas/purchase.schema';
import { BranchesModule } from '../branches/branches.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Vehicle.name, schema: VehicleSchema },
      { name: Expense.name, schema: ExpenseSchema },
      { name: Purchase.name, schema: PurchaseSchema },
    ]),
    BranchesModule,
  ],
  controllers: [VehiclesController],
  providers: [VehiclesService],
  exports: [VehiclesService, MongooseModule],
})
export class VehiclesModule {}
