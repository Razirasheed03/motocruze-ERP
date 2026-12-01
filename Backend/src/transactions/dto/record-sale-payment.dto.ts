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

export class RecordSalePaymentDto {
  @IsString()
  @IsNotEmpty()
  saleId!: string;

  @IsString()
  @IsNotEmpty()
  destinationAccountId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  amountPaise!: number;

  @IsDateString()
  paymentDate!: string;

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
