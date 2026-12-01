import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { BranchesModule } from './branches/branches.module';
import { DatabaseModule } from './database/database.module';
import { VehiclesModule } from './vehicles/vehicles.module';
import { PurchasesModule } from './purchases/purchases.module';
import { ExpensesModule } from './expenses/expenses.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { ProfitRulesModule } from './profit-rules/profit-rules.module';
import { SalesModule } from './sales/sales.module';
import { ReportsModule } from './reports/reports.module';
import { AccountsModule } from './accounts/accounts.module';
import { TransactionsModule } from './transactions/transactions.module';
import { FinanceModule } from './finance/finance.module';
import { UploadsModule } from './uploads/uploads.module';
import { SearchModule } from './search/search.module';
import { HealthController } from './common/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    MongooseModule.forRootAsync({
      useFactory: () => ({
        uri: process.env.MONGODB_URI,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        connectTimeoutMS: 10000,
        connectionFactory: (connection) => {
          connection.on('connected', () =>
            console.log('MongoDB connected successfully'),
          );
          connection.on('disconnected', () =>
            console.warn('MongoDB disconnected'),
          );
          connection.on('error', (err: Error) =>
            console.error('MongoDB connection error:', err.message),
          );
          return connection;
        },
      }),
    }),
    AuthModule,
    UsersModule,
    BranchesModule,
    DatabaseModule,
    VehiclesModule,
    PurchasesModule,
    ExpensesModule,
    DashboardModule,
    ProfitRulesModule,
    SalesModule,
    ReportsModule,
    AccountsModule,
    TransactionsModule,
    FinanceModule,
    UploadsModule,
    SearchModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
