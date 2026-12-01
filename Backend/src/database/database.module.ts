import { Module, OnApplicationBootstrap } from '@nestjs/common';
import { BranchesModule } from '../branches/branches.module';
import { BranchesService } from '../branches/branches.service';
import { ProfitRulesModule } from '../profit-rules/profit-rules.module';
import { ProfitRulesService } from '../profit-rules/profit-rules.service';
import { AccountsModule } from '../accounts/accounts.module';
import { AccountsService } from '../accounts/accounts.service';

@Module({
  imports: [BranchesModule, ProfitRulesModule, AccountsModule],
})
export class DatabaseModule implements OnApplicationBootstrap {
  constructor(
    private readonly branchesService: BranchesService,
    private readonly profitRulesService: ProfitRulesService,
    private readonly accountsService: AccountsService,
  ) {}

  onApplicationBootstrap(): void {
    void this.seedDefaults();
  }

  private async seedDefaults(): Promise<void> {
    try {
      await this.branchesService.seedBranches();
      await this.profitRulesService.seedDefaultRules();
      await this.accountsService.seedDefaultAccounts();
    } catch (err) {
      console.error(
        'Database bootstrap seeding error:',
        err instanceof Error ? err.message : err,
      );
    }
  }
}
