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
import { OwnershipTransferStatus } from '../schemas/purchase.schema';

export class UpdatePurchaseDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  branchId?: string;

  @IsOptional()
  @IsDateString()
  purchaseDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  purchasePrice?: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  sellerName?: string;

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
}
