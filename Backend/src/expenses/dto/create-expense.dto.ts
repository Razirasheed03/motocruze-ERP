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
import {
  ExpenseCategory,
  ExpenseScope,
  PaymentMethod,
} from '../schemas/expense.schema';

export class CreateExpenseDto {
  @IsString()
  @IsNotEmpty()
  branchId!: string;

  @IsEnum(ExpenseScope)
  scope!: ExpenseScope;

  @IsOptional()
  @IsString()
  vehicleId?: string;

  @IsEnum(ExpenseCategory)
  category!: ExpenseCategory;

  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  description!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  amount!: number;

  @IsDateString()
  expenseDate!: string;

  @IsOptional()
  @IsString()
  paidBy?: string;

  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  receiptUrl?: string;
}
