import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TransactionPaymentMethod } from '../schemas/transaction.schema';

export class RecordPartnerCapitalDto {
  @IsString()
  @IsNotEmpty()
  partnerUserId!: string;

  @IsString()
  @IsNotEmpty()
  branchId!: string;

  /**
   * For CONTRIBUTION: destination account where money enters.
   * For WITHDRAWAL: source account where money leaves.
   */
  @IsString()
  @IsNotEmpty()
  accountId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  amountPaise!: number;

  @IsDateString()
  transactionDate!: string;

  @IsOptional()
  @IsEnum(TransactionPaymentMethod)
  paymentMethod?: TransactionPaymentMethod =
    TransactionPaymentMethod.BANK_TRANSFER;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  referenceNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  receiptUrl?: string;
}
