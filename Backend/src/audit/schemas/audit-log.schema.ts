import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export enum AuditEntityType {
  PURCHASE = 'PURCHASE',
  EXPENSE = 'EXPENSE',
  SALE = 'SALE',
  PROFIT_RULE = 'PROFIT_RULE',
  PROFIT_ALLOCATION = 'PROFIT_ALLOCATION',
  ACCOUNT = 'ACCOUNT',
  TRANSACTION = 'TRANSACTION',
}

export enum AuditAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  FINALIZE = 'FINALIZE',
  REVERSE = 'REVERSE',
}

export type AuditLogDocument = AuditLog & Document;

@Schema({ timestamps: true })
export class AuditLog {
  @Prop({ type: String, enum: AuditEntityType, required: true, index: true })
  entityType!: AuditEntityType;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  entityId!: Types.ObjectId;

  @Prop({ type: String, enum: AuditAction, required: true })
  action!: AuditAction;

  @Prop({ type: Object, required: true })
  changes!: Record<string, { from: unknown; to: unknown }>;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  performedBy!: Types.ObjectId;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);

AuditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
