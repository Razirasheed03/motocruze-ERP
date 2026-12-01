import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument, UserRole } from './schemas/user.schema';

export interface UpsertUserPayload {
  googleId: string;
  email: string;
  name: string;
  profileImage?: string;
}

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase() }).exec();
  }

  async findByGoogleId(googleId: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ googleId }).exec();
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async upsertFromGoogle(payload: UpsertUserPayload): Promise<UserDocument> {
    const existing = await this.findByEmail(payload.email);

    if (existing) {
      if (!existing.isActive) {
        throw new ForbiddenException('User account is inactive.');
      }
      existing.googleId = payload.googleId;
      existing.name = payload.name;
      if (payload.profileImage) {
        existing.profileImage = payload.profileImage;
      }
      return existing.save();
    }

    const newUser = new this.userModel({
      ...payload,
      email: payload.email.toLowerCase(),
      role: UserRole.PARTNER,
      isActive: true,
    });

    return newUser.save();
  }

  async findAll(): Promise<UserDocument[]> {
    return this.userModel.find({ isActive: true }).exec();
  }
}
