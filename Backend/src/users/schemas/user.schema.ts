import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export enum UserRole {
  ADMIN = 'ADMIN',
  PARTNER = 'PARTNER',
}

export type UserDocument = User & Document;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true })
  name!: string;

  @Prop({ required: true, unique: true, lowercase: true })
  email!: string;

  @Prop({ required: true })
  googleId!: string;

  @Prop()
  profileImage?: string;

  @Prop({ type: String, enum: UserRole, default: UserRole.PARTNER })
  role!: UserRole;

  @Prop({ default: true })
  isActive!: boolean;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Index for faster lookups (email already has unique index via @Prop)
UserSchema.index({ googleId: 1 });
