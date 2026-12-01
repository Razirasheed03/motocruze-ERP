import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProfitRulesController } from './profit-rules.controller';
import { ProfitRulesService } from './profit-rules.service';
import { ProfitRule, ProfitRuleSchema } from './schemas/profit-rule.schema';
import {
  ProfitAllocation,
  ProfitAllocationSchema,
} from '../profit-allocations/schemas/profit-allocation.schema';
import { BranchesModule } from '../branches/branches.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ProfitRule.name, schema: ProfitRuleSchema },
      { name: ProfitAllocation.name, schema: ProfitAllocationSchema },
    ]),
    BranchesModule,
    AuditModule,
  ],
  controllers: [ProfitRulesController],
  providers: [ProfitRulesService],
  exports: [ProfitRulesService, MongooseModule],
})
export class ProfitRulesModule {}
