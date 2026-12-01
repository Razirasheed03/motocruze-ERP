import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export enum OwnershipTransferStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
}

export type PurchaseDocument = Purchase & Document;

@Schema({ timestamps: true })
export class Purchase {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branchId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Vehicle', required: true, unique: true })
  vehicleId!: Types.ObjectId;

  @Prop({ type: Date, required: true, index: true })
  purchaseDate!: Date;

  /**
   * Stored as integer paise (1 INR = 100 paise) to avoid floating-point errors.
   */
  @Prop({ required: true, min: 0 })
  purchasePrice!: number;

  @Prop({ required: true, trim: true })
  sellerName!: string;

  @Prop({ trim: true })
  sellerPhone?: string;

  @Prop({ trim: true })
  sellerAddress?: string;

  @Prop({ trim: true })
  sellerNotes?: string;

  @Prop({
    type: String,
    enum: OwnershipTransferStatus,
    default: OwnershipTransferStatus.PENDING,
  })
  ownershipTransferStatus?: OwnershipTransferStatus;

  @Prop({ trim: true })
  notes?: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  updatedBy!: Types.ObjectId;
}

export const PurchaseSchema = SchemaFactory.createForClass(Purchase);

PurchaseSchema.index({ branchId: 1, purchaseDate: -1 });
PurchaseSchema.index({ purchaseDate: -1 });
PurchaseSchema.index({ createdAt: -1 });
