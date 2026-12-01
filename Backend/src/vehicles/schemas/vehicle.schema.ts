import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export enum FuelType {
  PETROL = 'PETROL',
  DIESEL = 'DIESEL',
  CNG = 'CNG',
  ELECTRIC = 'ELECTRIC',
  OTHER = 'OTHER',
}

export enum TransmissionType {
  MANUAL = 'MANUAL',
  AUTOMATIC = 'AUTOMATIC',
  OTHER = 'OTHER',
}

export enum VehicleStatus {
  AVAILABLE = 'AVAILABLE',
  RESERVED = 'RESERVED',
  SOLD = 'SOLD',
  INACTIVE = 'INACTIVE',
}

export function normalizeRegistrationNumber(reg: string): string {
  return reg.trim().toUpperCase().replace(/\s+/g, '');
}

export type VehicleDocument = Vehicle & Document;

@Schema({ timestamps: true })
export class Vehicle {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branchId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Purchase', index: true })
  purchaseId?: Types.ObjectId;

  @Prop({
    required: true,
    trim: true,
    uppercase: true,
    set: (val: string) => (val ? normalizeRegistrationNumber(val) : val),
  })
  registrationNumber!: string;

  @Prop({ required: true, trim: true })
  make!: string;

  @Prop({ required: true, trim: true })
  model!: string;

  @Prop({ trim: true })
  variant?: string;

  @Prop({ required: true, min: 1950 })
  manufacturingYear!: number;

  @Prop({ type: String, enum: FuelType, required: true })
  fuelType!: FuelType;

  @Prop({ type: String, enum: TransmissionType, required: true })
  transmission!: TransmissionType;

  @Prop({ trim: true })
  color?: string;

  @Prop({ required: true, min: 0 })
  odometer!: number;

  @Prop({ min: 1 })
  ownershipCount?: number;

  @Prop({ trim: true, uppercase: true })
  chassisNumber?: string;

  @Prop({ trim: true, uppercase: true })
  engineNumber?: string;

  @Prop({ trim: true })
  description?: string;

  @Prop({ trim: true })
  imageUrl?: string;

  @Prop({
    type: String,
    enum: VehicleStatus,
    default: VehicleStatus.AVAILABLE,
    index: true,
  })
  status!: VehicleStatus;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  updatedBy!: Types.ObjectId;
}

export const VehicleSchema = SchemaFactory.createForClass(Vehicle);

VehicleSchema.index({ branchId: 1, status: 1 });
VehicleSchema.index({ registrationNumber: 1 });
VehicleSchema.index({ make: 1, model: 1 });
VehicleSchema.index({ manufacturingYear: -1 });
VehicleSchema.index({ createdAt: -1 });
