import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { FuelType, TransmissionType } from '../schemas/vehicle.schema';

const MAX_YEAR = new Date().getFullYear() + 1;

export class UpdateVehicleDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  branchId?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  registrationNumber?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  make?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  model?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  variant?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1950)
  @Max(MAX_YEAR)
  manufacturingYear?: number;

  @IsOptional()
  @IsEnum(FuelType)
  fuelType?: FuelType;

  @IsOptional()
  @IsEnum(TransmissionType)
  transmission?: TransmissionType;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  color?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  odometer?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  ownershipCount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  chassisNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  engineNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}
