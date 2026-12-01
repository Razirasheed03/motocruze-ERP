import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { UserDocument } from '../users/schemas/user.schema';
import { TransactionsService } from './transactions.service';
import { QueryTransactionsDto } from './dto/query-transactions.dto';
import { ReverseTransactionDto } from './dto/reverse-transaction.dto';
import { RecordSalePaymentDto } from './dto/record-sale-payment.dto';
import { RecordPartnerSettlementDto } from './dto/record-partner-settlement.dto';
import { RecordPartnerReimbursementDto } from './dto/record-partner-reimbursement.dto';
import { RecordPartnerCapitalDto } from './dto/record-partner-capital.dto';
import { RecordCompanyFundDto } from './dto/record-company-fund.dto';
import { RecordInternalTransferDto } from './dto/record-transfer.dto';
import { TransactionType } from './schemas/transaction.schema';

@Controller('transactions')
@UseGuards(JwtAuthGuard)
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Get()
  findAll(@Query() query: QueryTransactionsDto) {
    return this.transactionsService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.transactionsService.findOne(id);
  }

  @Post('sale-payment')
  recordSalePayment(
    @Body() dto: RecordSalePaymentDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.transactionsService.recordSalePayment(
      dto,
      user._id as Types.ObjectId,
    );
  }

  @Post('partner-settlement')
  recordPartnerSettlement(
    @Body() dto: RecordPartnerSettlementDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.transactionsService.recordPartnerSettlement(
      dto,
      user._id as Types.ObjectId,
    );
  }

  @Post('partner-reimbursement')
  recordPartnerReimbursement(
    @Body() dto: RecordPartnerReimbursementDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.transactionsService.recordPartnerReimbursement(
      dto,
      user._id as Types.ObjectId,
    );
  }

  @Post('partner-capital-contribution')
  recordCapitalContribution(
    @Body() dto: RecordPartnerCapitalDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.transactionsService.recordPartnerCapital(
      TransactionType.PARTNER_CAPITAL_CONTRIBUTION,
      dto,
      user._id as Types.ObjectId,
    );
  }

  @Post('partner-withdrawal')
  recordPartnerWithdrawal(
    @Body() dto: RecordPartnerCapitalDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.transactionsService.recordPartnerCapital(
      TransactionType.PARTNER_WITHDRAWAL,
      dto,
      user._id as Types.ObjectId,
    );
  }

  @Post('company-fund-addition')
  recordCompanyFundAddition(
    @Body() dto: RecordCompanyFundDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.transactionsService.recordCompanyFund(
      TransactionType.COMPANY_FUND_ADDITION,
      dto,
      user._id as Types.ObjectId,
    );
  }

  @Post('company-fund-withdrawal')
  recordCompanyFundWithdrawal(
    @Body() dto: RecordCompanyFundDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.transactionsService.recordCompanyFund(
      TransactionType.COMPANY_FUND_WITHDRAWAL,
      dto,
      user._id as Types.ObjectId,
    );
  }

  @Post('internal-transfer')
  recordInternalTransfer(
    @Body() dto: RecordInternalTransferDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.transactionsService.recordInternalTransfer(
      dto,
      user._id as Types.ObjectId,
    );
  }

  @Post(':id/reverse')
  reverseTransaction(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ReverseTransactionDto,
    @CurrentUser() user: UserDocument,
  ) {
    return this.transactionsService.reverseTransaction(
      id,
      dto,
      user._id as Types.ObjectId,
    );
  }
}
