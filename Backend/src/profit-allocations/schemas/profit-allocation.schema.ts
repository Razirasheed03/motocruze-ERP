import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export enum RecipientType {
  RAZI = 'RAZI',
  NADEEM = 'NADEEM',
  COMPANY = 'COMPANY',
}

export enum ProfitAllocationStatus {
  PENDING = 'PENDING',
  PARTIALLY_SETTLED = 'PARTIALLY_SETTLED',
  SETTLED = 'SETTLED',
  REVERSED = 'REVERSED',
}

@Schema({ _id: false })
export class ProfitRuleSnapshot {
  @Prop({ required: true })
  raziPercentage!: number;

  @Prop({ required: true })
  nadeemPercentage!: number;

  @Prop({ required: true })
  companyPercentage!: number;

  @Prop({ type: Date, required: true })
  effectiveFrom!: Date;
}

export const ProfitRuleSnapshotSchema =
  SchemaFactory.createForClass(ProfitRuleSnapshot);

export type ProfitAllocationDocument = ProfitAllocation & Document;

@Schema({ timestamps: true })
export class ProfitAllocation {
  @Prop({ type: Types.ObjectId, ref: 'Sale', required: true, index: true })
  saleId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branchId!: Types.ObjectId;

  @Prop({ type: String, enum: RecipientType, required: true })
  recipientType!: RecipientType;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  recipientUserId?: Types.ObjectId;

  @Prop({ required: true, min: 0, max: 100 })
  percentage!: number;

  /**
   * Stored as integer paise (1 INR = 100 paise) to avoid floating-point errors.
   */
  @Prop({ required: true, min: 0 })
  amountPaise!: number;

  @Prop({ required: true, default: 0, min: 0 })
  settledAmountPaise!: number;

  @Prop({ type: Types.ObjectId, ref: 'ProfitRule', required: true })
  ruleId!: Types.ObjectId;

  @Prop({ type: ProfitRuleSnapshotSchema, required: true })
  ruleSnapshot!: ProfitRuleSnapshot;

  @Prop({
    type: String,
    enum: ProfitAllocationStatus,
    default: ProfitAllocationStatus.PENDING,
  })
  status!: ProfitAllocationStatus;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy!: Types.ObjectId;
}

export const ProfitAllocationSchema =
  SchemaFactory.createForClass(ProfitAllocation);

ProfitAllocationSchema.index(
  { saleId: 1, recipientType: 1 },
  { unique: true, name: 'uniq_sale_recipient_allocation' },
);
ProfitAllocationSchema.index({ branchId: 1, status: 1 });
