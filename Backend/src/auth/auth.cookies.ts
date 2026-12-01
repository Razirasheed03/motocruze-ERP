import type { CookieOptions, Request } from 'express';

export const AUTH_COOKIE_NAME = 'motocruze_token';
export const AUTH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function isCrossSiteHttpsAuth(
  req?: Pick<Request, 'secure' | 'headers'>,
): boolean {
  if (process.env.NODE_ENV === 'production') {
    return true;
  }

  const frontendUrl = (process.env.FRONTEND_URL ?? '').trim().toLowerCase();
  if (frontendUrl.startsWith('https://')) {
    return true;
  }

  const forwardedProto = req?.headers?.['x-forwarded-proto'];
  const proto = Array.isArray(forwardedProto)
    ? forwardedProto[0]
    : forwardedProto;
  if (req?.secure || proto?.toLowerCase().includes('https')) {
    return true;
  }

  return false;
}

export function getAuthCookieOptions(
  req?: Pick<Request, 'secure' | 'headers'>,
): CookieOptions {
  const crossSiteHttps = isCrossSiteHttpsAuth(req);
  return {
    httpOnly: true,
    secure: crossSiteHttps,
    sameSite: crossSiteHttps ? 'none' : 'lax',
    path: '/',
  };
}
