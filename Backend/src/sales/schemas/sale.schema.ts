import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { VehicleStatus } from '../../vehicles/schemas/vehicle.schema';

export enum SaleStatus {
  DRAFT = 'DRAFT',
  FINALIZED = 'FINALIZED',
  REVERSED = 'REVERSED',
}

export enum ProfitOutcome {
  PROFIT = 'PROFIT',
  BREAKEVEN = 'BREAKEVEN',
  LOSS_REVIEW_REQUIRED = 'LOSS_REVIEW_REQUIRED',
}

@Schema({ _id: false })
export class SaleProfitSnapshot {
  @Prop({ required: true, min: 0 })
  purchasePricePaise!: number;

  @Prop({ required: true, min: 0 })
  totalExpensesPaise!: number;

  @Prop({ required: true, min: 0 })
  totalInvestmentPaise!: number;

  @Prop({ required: true, min: 0 })
  salePricePaise!: number;

  @Prop({ required: true })
  profitPaise!: number;

  @Prop({ type: Date, required: true })
  calculatedAt!: Date;

  @Prop({ type: String, enum: ProfitOutcome, required: true })
  profitOutcome!: ProfitOutcome;
}

export const SaleProfitSnapshotSchema =
  SchemaFactory.createForClass(SaleProfitSnapshot);

export type SaleDocument = Sale & Document;

@Schema({ timestamps: true })
export class Sale {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branchId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Vehicle', required: true })
  vehicleId!: Types.ObjectId;

  /**
   * Set to vehicleId when status is DRAFT or FINALIZED; undefined when REVERSED.
   * Combined with a sparse unique index, this guarantees at the database level
   * that a vehicle can never have more than one active sale (preventing any
   * concurrent DRAFT + DRAFT, FINALIZED + FINALIZED, or DRAFT + FINALIZED combination).
   */
  @Prop({ type: Types.ObjectId, ref: 'Vehicle' })
  activeVehicleId?: Types.ObjectId;

  @Prop({ type: Date, required: true, index: true })
  saleDate!: Date;

  /**
   * Stored as integer paise (1 INR = 100 paise) to avoid floating-point errors.
   */
  @Prop({ required: true, min: 0 })
  salePrice!: number;

  @Prop({ required: true, trim: true })
  buyerName!: string;

  @Prop({ trim: true })
  buyerPhone?: string;

  @Prop({ trim: true })
  buyerAddress?: string;

  @Prop({ trim: true })
  paymentNotes?: string;

  @Prop({ trim: true })
  notes?: string;

  @Prop({
    type: String,
    enum: SaleStatus,
    default: SaleStatus.DRAFT,
    index: true,
  })
  status!: SaleStatus;

  @Prop({ type: SaleProfitSnapshotSchema })
  snapshot?: SaleProfitSnapshot;

  @Prop({ type: String, enum: VehicleStatus })
  previousVehicleStatus?: VehicleStatus;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  finalizedBy?: Types.ObjectId;

  @Prop({ type: Date })
  finalizedAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  reversedBy?: Types.ObjectId;

  @Prop({ type: Date })
  reversedAt?: Date;

  @Prop({ trim: true })
  reversalReason?: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  updatedBy!: Types.ObjectId;
}

export const SaleSchema = SchemaFactory.createForClass(Sale);

// Enforce at most one active sale (whether DRAFT or FINALIZED) per vehicle at the database level.
SaleSchema.index(
  { activeVehicleId: 1 },
  {
    name: 'unique_active_sale_per_vehicle',
    unique: true,
    sparse: true,
  },
);

SaleSchema.index({ branchId: 1, saleDate: -1 });
SaleSchema.index({ createdAt: -1 });
