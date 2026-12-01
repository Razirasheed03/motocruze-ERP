import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Branch, BranchDocument } from './schemas/branch.schema';

@Injectable()
export class BranchesService {
  constructor(
    @InjectModel(Branch.name) private branchModel: Model<BranchDocument>,
  ) {}

  async findAll(): Promise<BranchDocument[]> {
    return this.branchModel.find({ isActive: true }).exec();
  }

  async findByCode(code: string): Promise<BranchDocument | null> {
    return this.branchModel.findOne({ code: code.toUpperCase() }).exec();
  }

  async findById(id: string): Promise<BranchDocument | null> {
    return this.branchModel.findById(id).exec();
  }

  /**
   * Seed the two initial branches.
   * Uses upsert to prevent duplicates on restart.
   */
  async seedBranches(): Promise<void> {
    const branches = [
      { name: 'Kannur', code: 'KNR' },
      { name: 'Malappuram', code: 'MLP' },
    ];

    for (const branch of branches) {
      await this.branchModel
        .findOneAndUpdate(
          { code: branch.code },
          { $setOnInsert: branch },
          { upsert: true, new: true },
        )
        .exec();
    }

    console.log('Branches seeded (duplicates safely skipped).');
  }
}
