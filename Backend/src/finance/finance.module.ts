import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';
import {
  Account,
  AccountSchema,
} from '../accounts/schemas/account.schema';
import {
  Transaction,
  TransactionSchema,
} from '../transactions/schemas/transaction.schema';
import { Sale, SaleSchema } from '../sales/schemas/sale.schema';
import {
  ProfitAllocation,
  ProfitAllocationSchema,
} from '../profit-allocations/schemas/profit-allocation.schema';
import { Expense, ExpenseSchema } from '../expenses/schemas/expense.schema';
import { UsersModule } from '../users/users.module';
import { BranchesModule } from '../branches/branches.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Account.name, schema: AccountSchema },
      { name: Transaction.name, schema: TransactionSchema },
      { name: Sale.name, schema: SaleSchema },
      { name: ProfitAllocation.name, schema: ProfitAllocationSchema },
      { name: Expense.name, schema: ExpenseSchema },
    ]),
    UsersModule,
    BranchesModule,
  ],
  controllers: [FinanceController],
  providers: [FinanceService],
  exports: [FinanceService],
})
export class FinanceModule {}
