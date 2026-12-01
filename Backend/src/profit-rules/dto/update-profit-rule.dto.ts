import { IsBoolean, IsDateString, IsOptional } from 'class-validator';

export class UpdateProfitRuleDto {
  @IsOptional()
  @IsDateString()
  effectiveFrom?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
