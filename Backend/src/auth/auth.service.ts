import {
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { UserDocument } from '../users/schemas/user.schema';

interface GoogleProfile {
  googleId: string;
  name: string;
  email: string;
  profileImage?: string;
}

interface JwtTokenPayload {
  sub: string;
  email: string;
  role: string;
}

@Injectable()
export class AuthService {
  private readonly allowedEmails: string[];

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {
    const rawEmails = process.env.ALLOWED_EMAILS ?? '';
    this.allowedEmails = rawEmails
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
  }

  async validateGoogleUser(profile: GoogleProfile): Promise<UserDocument> {
    const email = profile.email.toLowerCase();

    if (!this.allowedEmails.includes(email)) {
      throw new ForbiddenException(
        'Access denied. This is a private application.',
      );
    }

    return this.usersService.upsertFromGoogle(profile);
  }

  generateJwt(user: UserDocument): string {
    const payload: JwtTokenPayload = {
      sub: (user._id as unknown as string).toString(),
      email: user.email,
      role: user.role,
    };

    return this.jwtService.sign(payload);
  }

  getAllowedEmails(): string[] {
    return this.allowedEmails;
  }
}
