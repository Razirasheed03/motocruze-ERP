import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ReverseSaleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reversalReason!: string;
}
