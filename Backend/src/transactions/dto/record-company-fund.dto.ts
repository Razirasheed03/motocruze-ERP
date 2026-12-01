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

export class RecordCompanyFundDto {
  @IsString()
  @IsNotEmpty()
  branchId!: string;

  /**
   * Optional account if the addition comes from or withdrawal goes to a real business account.
   */
  @IsOptional()
  @IsString()
  accountId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  amountPaise!: number;

  @IsDateString()
  transactionDate!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  description!: string;

  @IsOptional()
  @IsEnum(TransactionPaymentMethod)
  paymentMethod?: TransactionPaymentMethod;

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
