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
import {
  AUTH_COOKIE_MAX_AGE_MS,
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
} from './auth.cookies';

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
    const frontendUrl = (process.env.FRONTEND_URL ?? 'http://localhost:3000')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');

    try {
      const user = await this.authService.validateGoogleUser(googleUser);
      const token = this.authService.generateJwt(user);

      res.cookie(AUTH_COOKIE_NAME, token, {
        ...getAuthCookieOptions(req),
        maxAge: AUTH_COOKIE_MAX_AGE_MS,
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
   * Logout: clear the cookie using matching attributes.
   */
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  logoutPost(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE_NAME, getAuthCookieOptions(req));
    return { message: 'Logged out successfully.' };
  }

  @HttpCode(HttpStatus.OK)
  @Get('logout')
  @UseGuards(JwtAuthGuard)
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE_NAME, getAuthCookieOptions(req));
    return { message: 'Logged out successfully.' };
  }
}
