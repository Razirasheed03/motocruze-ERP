import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const loadModule = createRequire(`${process.cwd()}/package.json`);
const {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  isHttpsAuth,
} = loadModule('./dist/auth/auth.cookies.js') as typeof import('./auth.cookies');
const { AuthController } = loadModule(
  './dist/auth/auth.controller.js',
) as typeof import('./auth.controller');

describe('Auth Cookie Options & Logout (Same-Origin Proxy)', () => {
  it('uses SameSite=Lax, Secure, HttpOnly, Path=/ and no domain in production', () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevFrontend = process.env.FRONTEND_URL;
    try {
      process.env.NODE_ENV = 'production';
      process.env.FRONTEND_URL = 'https://motocruze-erp.vercel.app';

      const opts = getAuthCookieOptions();
      assert.equal(opts.httpOnly, true);
      assert.equal(opts.secure, true);
      assert.equal(opts.sameSite, 'lax');
      assert.equal(opts.path, '/');
      assert.equal(opts.domain, undefined);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.FRONTEND_URL = prevFrontend;
    }
  });

  it('uses SameSite=Lax and Secure when FRONTEND_URL is HTTPS or behind HTTPS proxy', () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevFrontend = process.env.FRONTEND_URL;
    try {
      process.env.NODE_ENV = 'development';
      process.env.FRONTEND_URL = 'https://motocruze-erp.vercel.app';
      assert.equal(isHttpsAuth(), true);
      assert.deepEqual(getAuthCookieOptions(), {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
      });

      process.env.FRONTEND_URL = 'http://localhost:3000';
      assert.equal(
        isHttpsAuth({
          secure: false,
          headers: { 'x-forwarded-proto': 'https' },
        }),
        true,
      );
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.FRONTEND_URL = prevFrontend;
    }
  });

  it('uses SameSite=Lax and Secure=false on localhost HTTP development', () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevFrontend = process.env.FRONTEND_URL;
    try {
      process.env.NODE_ENV = 'development';
      process.env.FRONTEND_URL = 'http://localhost:3000';

      const opts = getAuthCookieOptions({ secure: false, headers: {} });
      assert.deepEqual(opts, {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/',
      });
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.FRONTEND_URL = prevFrontend;
    }
  });

  it('logout clears cookie using exact matching production attributes', () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevFrontend = process.env.FRONTEND_URL;
    try {
      process.env.NODE_ENV = 'production';
      process.env.FRONTEND_URL = 'https://motocruze-erp.vercel.app';

      const cleared: Array<{ name: string; options: unknown }> = [];
      const controller = new AuthController({} as never);
      const mockReq = { secure: true, headers: {} } as never;
      const mockRes = {
        clearCookie(name: string, options: unknown) {
          cleared.push({ name, options });
        },
      } as never;

      const result = controller.logoutPost(mockReq, mockRes);
      assert.deepEqual(result, { message: 'Logged out successfully.' });
      assert.equal(cleared.length, 1);
      assert.equal(cleared[0].name, AUTH_COOKIE_NAME);
      assert.deepEqual(cleared[0].options, {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
      });
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.FRONTEND_URL = prevFrontend;
    }
  });
});
