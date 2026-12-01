import {
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProfitRuleDto {
  @IsString()
  @IsNotEmpty()
  branchId!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  raziPercentage!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  nadeemPercentage!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  companyPercentage!: number;

  @IsDateString()
  effectiveFrom!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
