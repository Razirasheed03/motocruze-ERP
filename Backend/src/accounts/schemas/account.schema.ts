import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export enum AccountType {
  CASH = 'CASH',
  BANK = 'BANK',
  UPI = 'UPI',
}

export type AccountDocument = Account & Document;

@Schema({ timestamps: true })
export class Account {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ type: String, enum: AccountType, required: true, index: true })
  type!: AccountType;

  @Prop({ type: Types.ObjectId, ref: 'Branch', index: true })
  branchId?: Types.ObjectId;

  @Prop({ trim: true })
  accountNumber?: string;

  @Prop({ trim: true })
  bankName?: string;

  /**
   * Stored as integer paise (1 INR = 100 paise) to avoid floating-point errors.
   */
  @Prop({ required: true, default: 0 })
  openingBalance!: number;

  /**
   * Stored as integer paise (1 INR = 100 paise).
   * Maintained atomically with financial transactions.
   */
  @Prop({ required: true, default: 0 })
  currentBalance!: number;

  @Prop({ default: true, index: true })
  isActive!: boolean;

  @Prop({ trim: true })
  notes?: string;

  @Prop({ default: false })
  isSystemSeed!: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  updatedBy?: Types.ObjectId;
}

export const AccountSchema = SchemaFactory.createForClass(Account);

AccountSchema.pre('validate', function () {
  if (!this.isSystemSeed && (!this.createdBy || !this.updatedBy)) {
    throw new Error(
      'createdBy and updatedBy are required for user-created accounts.',
    );
  }
});

AccountSchema.index({ type: 1, isActive: 1 });
AccountSchema.index({ branchId: 1, isActive: 1 });
AccountSchema.index({ createdAt: -1 });
