import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Account, AccountDocument, AccountType } from './schemas/account.schema';
import { BranchesService } from '../branches/branches.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, AuditEntityType } from '../audit/schemas/audit-log.schema';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';
import { QueryAccountsDto } from './dto/query-accounts.dto';
import { validateObjectId } from '../common/utils/object-id.util';

@Injectable()
export class AccountsService {
  constructor(
    @InjectModel(Account.name)
    private readonly accountModel: Model<AccountDocument>,
    private readonly branchesService: BranchesService,
    private readonly auditService: AuditService,
  ) {}

  async create(dto: CreateAccountDto, userId: Types.ObjectId) {
    let branchOid: Types.ObjectId | undefined;
    if (dto.branchId) {
      branchOid = validateObjectId(dto.branchId, 'branchId');
      const branch = await this.branchesService.findById(dto.branchId);
      if (!branch || !branch.isActive) {
        throw new BadRequestException('Selected branch does not exist.');
      }
    }

    const openingBalance = dto.openingBalance ?? 0;

    if (!userId) {
      throw new BadRequestException('Authenticated user is required.');
    }

    const account = new this.accountModel({
      name: dto.name.trim(),
      type: dto.type,
      branchId: branchOid,
      accountNumber: dto.accountNumber?.trim() || undefined,
      bankName: dto.bankName?.trim() || undefined,
      openingBalance,
      currentBalance: openingBalance,
      isActive: dto.isActive ?? true,
      notes: dto.notes?.trim() || undefined,
      isSystemSeed: false,
      createdBy: userId,
      updatedBy: userId,
    });

    const saved = await account.save();

    await this.auditService.log({
      entityType: AuditEntityType.ACCOUNT,
      entityId: saved._id as Types.ObjectId,
      action: AuditAction.CREATE,
      changes: {
        name: { from: null, to: saved.name },
        type: { from: null, to: saved.type },
        openingBalance: { from: null, to: saved.openingBalance },
      },
      performedBy: userId,
    });

    return this.findOne((saved._id as Types.ObjectId).toString());
  }

  async findAll(query: QueryAccountsDto) {
    const filter: Record<string, unknown> = {};

    if (query.branchId && query.branchId !== 'all') {
      const branchOid = validateObjectId(query.branchId, 'branchId');
      filter.$or = [{ branchId: branchOid }, { branchId: null }];
    }

    if (query.type) {
      filter.type = query.type;
    }

    if (query.isActive !== undefined) {
      filter.isActive = query.isActive;
    }

    return this.accountModel
      .find(filter)
      .sort({ type: 1, name: 1 })
      .populate('branchId', 'name code')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .lean()
      .exec();
  }

  async findOne(id: string) {
    const oid = validateObjectId(id, 'accountId');
    const account = await this.accountModel
      .findById(oid)
      .populate('branchId', 'name code')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .lean()
      .exec();

    if (!account) {
      throw new NotFoundException('Account not found.');
    }

    return account;
  }

  async update(id: string, dto: UpdateAccountDto, userId: Types.ObjectId) {
    const oid = validateObjectId(id, 'accountId');
    const account = await this.accountModel.findById(oid).exec();
    if (!account) {
      throw new NotFoundException('Account not found.');
    }

    const changes: Record<string, { from: unknown; to: unknown }> = {};

    if (dto.name !== undefined && dto.name.trim() !== account.name) {
      changes.name = { from: account.name, to: dto.name.trim() };
      account.name = dto.name.trim();
    }

    if (dto.type !== undefined && dto.type !== account.type) {
      changes.type = { from: account.type, to: dto.type };
      account.type = dto.type;
    }

    if (dto.branchId !== undefined) {
      const nextBranchOid = dto.branchId
        ? validateObjectId(dto.branchId, 'branchId')
        : undefined;
      const prevBranchOid = account.branchId?.toString();
      if ((nextBranchOid?.toString() ?? undefined) !== prevBranchOid) {
        changes.branchId = {
          from: prevBranchOid ?? null,
          to: nextBranchOid?.toString() ?? null,
        };
        account.branchId = nextBranchOid;
      }
    }

    if (dto.accountNumber !== undefined) {
      account.accountNumber = dto.accountNumber.trim() || undefined;
    }

    if (dto.bankName !== undefined) {
      account.bankName = dto.bankName.trim() || undefined;
    }

    if (dto.isActive !== undefined && dto.isActive !== account.isActive) {
      changes.isActive = { from: account.isActive, to: dto.isActive };
      account.isActive = dto.isActive;
    }

    if (dto.notes !== undefined) {
      account.notes = dto.notes.trim() || undefined;
    }

    account.updatedBy = userId;
    await account.save();

    await this.auditService.log({
      entityType: AuditEntityType.ACCOUNT,
      entityId: account._id as Types.ObjectId,
      action: AuditAction.UPDATE,
      changes,
      performedBy: userId,
    });

    return this.findOne(id);
  }

  async seedDefaultAccounts(): Promise<void> {
    const existingCount = await this.accountModel.countDocuments().exec();
    if (existingCount > 0) return;

    const [kannur, malappuram] = await Promise.all([
      this.branchesService.findByCode('KNR'),
      this.branchesService.findByCode('MLP'),
    ]);

    const defaultAccounts = [
      {
        name: 'Kannur Cash Drawer',
        type: AccountType.CASH,
        branchId: kannur?._id,
        openingBalance: 0,
        currentBalance: 0,
        isActive: true,
        isSystemSeed: true,
        notes: 'Primary physical cash drawer for Kannur branch',
      },
      {
        name: 'Malappuram Cash Drawer',
        type: AccountType.CASH,
        branchId: malappuram?._id,
        openingBalance: 0,
        currentBalance: 0,
        isActive: true,
        isSystemSeed: true,
        notes: 'Primary physical cash drawer for Malappuram branch',
      },
      {
        name: 'Federal Bank - MotoCruze Main',
        type: AccountType.BANK,
        bankName: 'Federal Bank',
        openingBalance: 0,
        currentBalance: 0,
        isActive: true,
        isSystemSeed: true,
        notes: 'Primary company bank account',
      },
    ];

    for (const acc of defaultAccounts) {
      const exists = await this.accountModel.exists({ name: acc.name }).exec();
      if (!exists) {
        await this.accountModel.create(acc);
      }
    }

    console.log('Default cash and bank accounts seeded.');
  }
}
