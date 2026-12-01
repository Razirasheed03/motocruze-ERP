import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ProfitRule, ProfitRuleDocument } from './schemas/profit-rule.schema';
import {
  ProfitAllocation,
  ProfitAllocationDocument,
} from '../profit-allocations/schemas/profit-allocation.schema';
import { BranchesService } from '../branches/branches.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, AuditEntityType } from '../audit/schemas/audit-log.schema';
import { CreateProfitRuleDto } from './dto/create-profit-rule.dto';
import { UpdateProfitRuleDto } from './dto/update-profit-rule.dto';
import { validateObjectId } from '../common/utils/object-id.util';

@Injectable()
export class ProfitRulesService {
  constructor(
    @InjectModel(ProfitRule.name)
    private readonly profitRuleModel: Model<ProfitRuleDocument>,
    @InjectModel(ProfitAllocation.name)
    private readonly allocationModel: Model<ProfitAllocationDocument>,
    private readonly branchesService: BranchesService,
    private readonly auditService: AuditService,
  ) {}

  async create(dto: CreateProfitRuleDto, userId: Types.ObjectId) {
    const branchOid = validateObjectId(dto.branchId, 'branchId');
    const branch = await this.branchesService.findById(dto.branchId);
    if (!branch || !branch.isActive) {
      throw new BadRequestException('Selected branch does not exist.');
    }

    const total =
      dto.raziPercentage + dto.nadeemPercentage + dto.companyPercentage;
    if (Math.abs(total - 100) > 1e-6) {
      throw new BadRequestException(
        'Profit sharing percentages must sum to exactly 100%.',
      );
    }

    const effectiveDate = new Date(dto.effectiveFrom);
    const existingRule = await this.profitRuleModel
      .findOne({
        branchId: branchOid,
        effectiveFrom: effectiveDate,
      })
      .exec();
    if (existingRule) {
      throw new ConflictException(
        'A profit rule with this effective date already exists for this branch.',
      );
    }

    const rule = new this.profitRuleModel({
      branchId: branchOid,
      raziPercentage: dto.raziPercentage,
      nadeemPercentage: dto.nadeemPercentage,
      companyPercentage: dto.companyPercentage,
      effectiveFrom: effectiveDate,
      isActive: dto.isActive ?? true,
      createdBy: userId,
      updatedBy: userId,
    });

    let saved: ProfitRuleDocument;
    try {
      saved = await rule.save();
    } catch (err: unknown) {
      if (
        err &&
        typeof err === 'object' &&
        (err as { code?: number }).code === 11000
      ) {
        throw new ConflictException(
          'A profit rule with this effective date already exists for this branch.',
        );
      }
      throw err;
    }

    await this.auditService.log({
      entityType: AuditEntityType.PROFIT_RULE,
      entityId: saved._id as Types.ObjectId,
      action: AuditAction.CREATE,
      changes: {
        branchId: { from: null, to: branchOid.toString() },
        raziPercentage: { from: null, to: dto.raziPercentage },
        nadeemPercentage: { from: null, to: dto.nadeemPercentage },
        companyPercentage: { from: null, to: dto.companyPercentage },
        effectiveFrom: { from: null, to: saved.effectiveFrom },
      },
      performedBy: userId,
    });

    return this.profitRuleModel
      .findById(saved._id)
      .populate('branchId', 'name code')
      .populate('createdBy', 'name email')
      .lean()
      .exec();
  }

  async findAll(branchId?: string) {
    const filter: Record<string, unknown> = {};
    if (branchId && branchId !== 'all') {
      const branchOid = validateObjectId(branchId, 'branchId');
      const branch = await this.branchesService.findById(branchId);
      if (!branch || !branch.isActive) {
        throw new BadRequestException('Selected branch does not exist.');
      }
      filter.branchId = branchOid;
    }

    return this.profitRuleModel
      .find(filter)
      .sort({ effectiveFrom: -1, createdAt: -1 })
      .populate('branchId', 'name code')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .lean()
      .exec();
  }

  async findApplicableRule(
    branchId: Types.ObjectId,
    saleDate: Date,
  ): Promise<ProfitRuleDocument | null> {
    return this.profitRuleModel
      .findOne({
        branchId,
        effectiveFrom: { $lte: saleDate },
        isActive: true,
      })
      .sort({ effectiveFrom: -1, createdAt: -1 })
      .exec();
  }

  async update(id: string, dto: UpdateProfitRuleDto, userId: Types.ObjectId) {
    const ruleOid = validateObjectId(id, 'ruleId');
    const rule = await this.profitRuleModel.findById(ruleOid).exec();
    if (!rule) {
      throw new NotFoundException('Profit rule not found.');
    }

    const usedInAllocations = await this.allocationModel
      .exists({ ruleId: rule._id })
      .exec();
    if (usedInAllocations && dto.effectiveFrom !== undefined) {
      throw new BadRequestException(
        'Cannot modify the effective date of a profit rule that has already been used in finalized sales. Create a new rule with a new effective date instead.',
      );
    }

    const changes: Record<string, { from: unknown; to: unknown }> = {};

    if (dto.effectiveFrom !== undefined) {
      const nextDate = new Date(dto.effectiveFrom);
      if (rule.effectiveFrom.getTime() !== nextDate.getTime()) {
        changes.effectiveFrom = { from: rule.effectiveFrom, to: nextDate };
        rule.effectiveFrom = nextDate;
      }
    }

    if (dto.isActive !== undefined && dto.isActive !== rule.isActive) {
      changes.isActive = { from: rule.isActive, to: dto.isActive };
      rule.isActive = dto.isActive;
    }

    rule.updatedBy = userId;
    await rule.save();

    await this.auditService.log({
      entityType: AuditEntityType.PROFIT_RULE,
      entityId: rule._id as Types.ObjectId,
      action: AuditAction.UPDATE,
      changes,
      performedBy: userId,
    });

    return this.profitRuleModel
      .findById(rule._id)
      .populate('branchId', 'name code')
      .populate('createdBy', 'name email')
      .populate('updatedBy', 'name email')
      .lean()
      .exec();
  }

  async seedDefaultRules(): Promise<void> {
    const kannur = await this.branchesService.findByCode('KNR');
    if (!kannur) return;

    const existingCount = await this.profitRuleModel
      .countDocuments({ branchId: kannur._id })
      .exec();
    if (existingCount > 0) return;

    await this.profitRuleModel
      .findOneAndUpdate(
        {
          branchId: kannur._id,
          effectiveFrom: new Date('2020-01-01T00:00:00.000Z'),
        },
        {
          $setOnInsert: {
            branchId: kannur._id,
            raziPercentage: 30,
            nadeemPercentage: 10,
            companyPercentage: 60,
            effectiveFrom: new Date('2020-01-01T00:00:00.000Z'),
            isActive: true,
          },
        },
        { upsert: true, new: true },
      )
      .exec();

    console.log('Kannur default profit rule seeded (30/10/60).');
  }
}
