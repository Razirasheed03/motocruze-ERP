import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  FuelType,
  TransmissionType,
  VehicleStatus,
} from '../../vehicles/schemas/vehicle.schema';
import { OwnershipTransferStatus } from '../schemas/purchase.schema';

const MAX_YEAR = new Date().getFullYear() + 1;

export class PurchaseVehicleInputDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  registrationNumber!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  make!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  model!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  variant?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1950)
  @Max(MAX_YEAR)
  manufacturingYear!: number;

  @IsEnum(FuelType)
  fuelType!: FuelType;

  @IsEnum(TransmissionType)
  transmission!: TransmissionType;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  color?: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  odometer!: number;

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

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;

  @IsOptional()
  @IsEnum(VehicleStatus)
  status?: VehicleStatus;
}

export class CreatePurchaseDto {
  @IsString()
  @IsNotEmpty()
  branchId!: string;

  @IsDateString()
  purchaseDate!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  purchasePrice!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  sellerName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  sellerPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  sellerAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  sellerNotes?: string;

  @IsOptional()
  @IsEnum(OwnershipTransferStatus)
  ownershipTransferStatus?: OwnershipTransferStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ValidateNested()
  @Type(() => PurchaseVehicleInputDto)
  vehicle!: PurchaseVehicleInputDto;
}
