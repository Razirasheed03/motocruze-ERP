import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ProfitRuleDocument = ProfitRule & Document;

@Schema({ timestamps: true })
export class ProfitRule {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branchId!: Types.ObjectId;

  @Prop({ required: true, min: 0, max: 100 })
  raziPercentage!: number;

  @Prop({ required: true, min: 0, max: 100 })
  nadeemPercentage!: number;

  @Prop({ required: true, min: 0, max: 100 })
  companyPercentage!: number;

  @Prop({ type: Date, required: true, index: true })
  effectiveFrom!: Date;

  @Prop({ default: true })
  isActive!: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  updatedBy?: Types.ObjectId;
}

export const ProfitRuleSchema = SchemaFactory.createForClass(ProfitRule);

ProfitRuleSchema.index(
  { branchId: 1, effectiveFrom: 1 },
  { unique: true, name: 'uniq_branch_effective_from' },
);
ProfitRuleSchema.index({ branchId: 1, effectiveFrom: -1 });

ProfitRuleSchema.pre('validate', function () {
  const sum =
    (this.raziPercentage ?? 0) +
    (this.nadeemPercentage ?? 0) +
    (this.companyPercentage ?? 0);
  if (Math.abs(sum - 100) > 1e-6) {
    throw new Error('Profit sharing percentages must sum to exactly 100.');
  }
});
