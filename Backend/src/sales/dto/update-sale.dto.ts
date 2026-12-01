import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateSaleDto {
  @IsOptional()
  @IsDateString()
  saleDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  salePrice?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  buyerName?: string;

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
