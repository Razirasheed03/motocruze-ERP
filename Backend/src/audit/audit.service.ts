import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  AuditAction,
  AuditEntityType,
  AuditLog,
  AuditLogDocument,
} from './schemas/audit-log.schema';

@Injectable()
export class AuditService {
  constructor(
    @InjectModel(AuditLog.name)
    private readonly auditLogModel: Model<AuditLogDocument>,
  ) {}

  async log(params: {
    entityType: AuditEntityType;
    entityId: Types.ObjectId;
    action: AuditAction;
    changes: Record<string, { from: unknown; to: unknown }>;
    performedBy: Types.ObjectId;
  }): Promise<void> {
    if (Object.keys(params.changes).length === 0) {
      return;
    }

    await this.auditLogModel.create({
      entityType: params.entityType,
      entityId: params.entityId,
      action: params.action,
      changes: params.changes,
      performedBy: params.performedBy,
    });
  }
}
