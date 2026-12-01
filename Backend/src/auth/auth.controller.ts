import {
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserDocument } from '../users/schemas/user.schema';
import { Public } from '../common/decorators/public.decorator';

interface GoogleUser {
  googleId: string;
  name: string;
  email: string;
  profileImage?: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Step 1: Redirect to Google OAuth consent screen.
   */
  @Public()
  @Get('google')
  @UseGuards(GoogleAuthGuard)
  googleLogin(): void {
    // Guard redirects to Google; body never reached
  }

  /**
   * Step 2: Google redirects here after the user consents.
   * We validate the user, issue a JWT in an HTTP-only cookie,
   * then redirect to the frontend dashboard.
   */
  @Public()
  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  async googleCallback(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const googleUser = req.user as GoogleUser;
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:3000';

    try {
      const user = await this.authService.validateGoogleUser(googleUser);
      const token = this.authService.generateJwt(user);

      const isProd = process.env.NODE_ENV === 'production';

      res.cookie('motocruze_token', token, {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? 'none' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        path: '/',
      });

      res.redirect(`${frontendUrl}/dashboard`);
    } catch {
      res.redirect(`${frontendUrl}/login?error=unauthorized`);
    }
  }

  /**
   * Returns the current authenticated user profile.
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMe(@CurrentUser() user: UserDocument) {
    return {
      id: user._id,
      name: user.name,
      email: user.email,
      profileImage: user.profileImage,
      role: user.role,
    };
  }

  /**
   * Logout: clear the cookie.
   */
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  logoutPost(@Res({ passthrough: true }) res: Response) {
    const isProd = process.env.NODE_ENV === 'production';
    res.clearCookie('motocruze_token', {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      path: '/',
    });
    return { message: 'Logged out successfully.' };
  }

  @HttpCode(HttpStatus.OK)
  @Get('logout')
  @UseGuards(JwtAuthGuard)
  logout(@Res({ passthrough: true }) res: Response) {
    const isProd = process.env.NODE_ENV === 'production';
    res.clearCookie('motocruze_token', {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      path: '/',
    });
    return { message: 'Logged out successfully.' };
  }
}
