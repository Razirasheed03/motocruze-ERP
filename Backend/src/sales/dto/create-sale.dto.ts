import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSaleDto {
  @IsString()
  @IsNotEmpty()
  branchId!: string;

  @IsString()
  @IsNotEmpty()
  vehicleId!: string;

  @IsDateString()
  saleDate!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  salePrice!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  buyerName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  buyerPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  buyerAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  paymentNotes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
