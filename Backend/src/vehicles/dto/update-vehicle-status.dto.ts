import { IsEnum } from 'class-validator';
import { VehicleStatus } from '../schemas/vehicle.schema';

export class UpdateVehicleStatusDto {
  @IsEnum(VehicleStatus)
  status!: VehicleStatus;
}
