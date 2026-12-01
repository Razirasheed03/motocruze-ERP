import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export enum TransactionType {
  CUSTOMER_SALE_PAYMENT = 'CUSTOMER_SALE_PAYMENT',
  CUSTOMER_PAYMENT_REFUND = 'CUSTOMER_PAYMENT_REFUND',
  PARTNER_PROFIT_SETTLEMENT = 'PARTNER_PROFIT_SETTLEMENT',
  PARTNER_REIMBURSEMENT = 'PARTNER_REIMBURSEMENT',
  PARTNER_CAPITAL_CONTRIBUTION = 'PARTNER_CAPITAL_CONTRIBUTION',
  PARTNER_WITHDRAWAL = 'PARTNER_WITHDRAWAL',
  COMPANY_FUND_WITHDRAWAL = 'COMPANY_FUND_WITHDRAWAL',
  COMPANY_FUND_ADDITION = 'COMPANY_FUND_ADDITION',
  EXPENSE_PAYMENT = 'EXPENSE_PAYMENT',
  PURCHASE_PAYMENT = 'PURCHASE_PAYMENT',
  INTERNAL_TRANSFER = 'INTERNAL_TRANSFER',
  ADJUSTMENT = 'ADJUSTMENT',
  TRANSACTION_REVERSAL = 'TRANSACTION_REVERSAL',
}

export enum TransactionStatus {
  POSTED = 'POSTED',
  REVERSED = 'REVERSED',
}

export enum TransactionPaymentMethod {
  CASH = 'CASH',
  BANK_TRANSFER = 'BANK_TRANSFER',
  UPI = 'UPI',
  CHEQUE = 'CHEQUE',
  OTHER = 'OTHER',
}

export type TransactionDocument = Transaction & Document;

@Schema({ timestamps: true })
export class Transaction {
  @Prop({ required: true, unique: true, index: true, uppercase: true })
  transactionNumber!: string;

  @Prop({ type: String, enum: TransactionType, required: true, index: true })
  type!: TransactionType;

  /**
   * Stored as integer paise (1 INR = 100 paise) to avoid floating-point errors.
   */
  @Prop({ required: true, min: 1 })
  amountPaise!: number;

  @Prop({ type: Date, required: true, index: true })
  transactionDate!: Date;

  @Prop({ type: Types.ObjectId, ref: 'Account', index: true })
  sourceAccountId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Account', index: true })
  destinationAccountId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branchId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', index: true })
  partnerUserId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Sale', index: true })
  saleId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Vehicle', index: true })
  vehicleId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Expense', index: true })
  expenseId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'ProfitAllocation', index: true })
  allocationId?: Types.ObjectId;

  @Prop({
    type: String,
    enum: TransactionPaymentMethod,
    default: TransactionPaymentMethod.BANK_TRANSFER,
  })
  paymentMethod!: TransactionPaymentMethod;

  @Prop({ trim: true })
  referenceNumber?: string;

  @Prop({ required: true, trim: true })
  description!: string;

  @Prop({ trim: true })
  notes?: string;

  @Prop({ trim: true })
  receiptUrl?: string;

  @Prop({ trim: true })
  idempotencyKey?: string;

  @Prop({
    type: String,
    enum: TransactionStatus,
    default: TransactionStatus.POSTED,
    index: true,
  })
  status!: TransactionStatus;

  @Prop({ type: Types.ObjectId, ref: 'Transaction' })
  reversalTransactionId?: Types.ObjectId;

  @Prop({ trim: true })
  reversalReason?: string;

  @Prop({ type: Date })
  reversedAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  reversedBy?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  updatedBy!: Types.ObjectId;
}

export const TransactionSchema = SchemaFactory.createForClass(Transaction);

TransactionSchema.index({ branchId: 1, transactionDate: -1 });
TransactionSchema.index({ sourceAccountId: 1, transactionDate: -1 });
TransactionSchema.index({ destinationAccountId: 1, transactionDate: -1 });
TransactionSchema.index({ partnerUserId: 1, type: 1 });
TransactionSchema.index({ saleId: 1 });
TransactionSchema.index({ createdAt: -1 });
TransactionSchema.index(
  { idempotencyKey: 1 },
  { unique: true, sparse: true, name: 'uniq_tx_idempotency_key' },
);
