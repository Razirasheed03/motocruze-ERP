import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export enum ExpenseScope {
  VEHICLE = 'VEHICLE',
  GENERAL = 'GENERAL',
}

export enum ExpenseCategory {
  PETROL = 'PETROL',
  INSURANCE = 'INSURANCE',
  MECHANICAL = 'MECHANICAL',
  SERVICE = 'SERVICE',
  CLEANING = 'CLEANING',
  TRANSPORT = 'TRANSPORT',
  DOCUMENTATION = 'DOCUMENTATION',
  ADVERTISEMENT = 'ADVERTISEMENT',
  OFFICE = 'OFFICE',
  OTHER = 'OTHER',
}

export enum PaymentMethod {
  CASH = 'CASH',
  BANK_TRANSFER = 'BANK_TRANSFER',
  UPI = 'UPI',
  CARD = 'CARD',
  OTHER = 'OTHER',
}

export type ExpenseDocument = Expense & Document;

@Schema({ timestamps: true })
export class Expense {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branchId!: Types.ObjectId;

  @Prop({ type: String, enum: ExpenseScope, required: true, index: true })
  scope!: ExpenseScope;

  @Prop({ type: Types.ObjectId, ref: 'Vehicle', index: true })
  vehicleId?: Types.ObjectId;

  @Prop({ type: String, enum: ExpenseCategory, required: true, index: true })
  category!: ExpenseCategory;

  @Prop({ required: true, trim: true })
  description!: string;

  /**
   * Stored as integer paise (1 INR = 100 paise) to avoid floating-point errors.
   */
  @Prop({ required: true, min: 1 })
  amount!: number;

  @Prop({ type: Date, required: true, index: true })
  expenseDate!: Date;

  @Prop({ type: Types.ObjectId, ref: 'User', index: true })
  paidBy?: Types.ObjectId;

  @Prop({ type: String, enum: PaymentMethod, required: true })
  paymentMethod!: PaymentMethod;

  @Prop({ trim: true })
  notes?: string;

  @Prop({ trim: true })
  receiptUrl?: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  updatedBy!: Types.ObjectId;
}

export const ExpenseSchema = SchemaFactory.createForClass(Expense);

ExpenseSchema.index({ branchId: 1, expenseDate: -1 });
ExpenseSchema.index({ vehicleId: 1, expenseDate: -1 });
ExpenseSchema.index({ scope: 1, branchId: 1 });
ExpenseSchema.index({ createdAt: -1 });
