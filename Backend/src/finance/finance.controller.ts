import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { FinanceService } from './finance.service';

@Controller('finance')
@UseGuards(JwtAuthGuard)
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('overview')
  getOverview(@Query('branchId') branchId?: string) {
    return this.financeService.getOverview(branchId);
  }

  @Get('partner-ledger/:partnerId')
  getPartnerLedger(
    @Param('partnerId', ParseObjectIdPipe) partnerId: string,
    @Query('branchId') branchId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.financeService.getPartnerLedger(partnerId, {
      branchId,
      startDate,
      endDate,
    });
  }

  @Get('company-fund')
  getCompanyFundLedger(
    @Query('branchId') branchId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.financeService.getCompanyFundLedger({
      branchId,
      startDate,
      endDate,
    });
  }

  @Get('receivables')
  getCustomerReceivables(
    @Query('branchId') branchId?: string,
    @Query('search') search?: string,
  ) {
    return this.financeService.getCustomerReceivables({
      branchId,
      search,
    });
  }

  @Get('reconciliation')
  getReconciliationReport(@Query('branchId') branchId?: string) {
    return this.financeService.getReconciliationReport(branchId);
  }
}
