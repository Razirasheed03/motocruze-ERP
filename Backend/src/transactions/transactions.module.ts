import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import {
  Transaction,
  TransactionSchema,
} from './schemas/transaction.schema';
import {
  Account,
  AccountSchema,
} from '../accounts/schemas/account.schema';
import { Sale, SaleSchema } from '../sales/schemas/sale.schema';
import {
  ProfitAllocation,
  ProfitAllocationSchema,
} from '../profit-allocations/schemas/profit-allocation.schema';
import { Expense, ExpenseSchema } from '../expenses/schemas/expense.schema';
import { BranchesModule } from '../branches/branches.module';
import { UsersModule } from '../users/users.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Transaction.name, schema: TransactionSchema },
      { name: Account.name, schema: AccountSchema },
      { name: Sale.name, schema: SaleSchema },
      { name: ProfitAllocation.name, schema: ProfitAllocationSchema },
      { name: Expense.name, schema: ExpenseSchema },
    ]),
    BranchesModule,
    UsersModule,
    AuditModule,
  ],
  controllers: [TransactionsController],
  providers: [TransactionsService],
  exports: [TransactionsService, MongooseModule],
})
export class TransactionsModule {}
