import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator.js';
import { IS_OPTIONAL_AUTH_KEY } from '../../common/decorators/optional-auth.decorator.js';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator.js';
import { ShopfrontAuthGuard, type TokenVerifierPort } from './shopfront-auth.guard.js';

interface MockRequest {
  headers: Record<string, string | undefined>;
  user?: AuthenticatedUser | null;
}

function createMockExecutionContext(request: MockRequest): ExecutionContext {
  const handler = () => undefined;
  class TestController {}

  return {
    getHandler: () => handler,
    getClass: () => TestController,
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('ShopfrontAuthGuard', () => {
  let reflector: Reflector;
  let verifyAccessTokenMock: ReturnType<
    typeof vi.fn<(token: string) => Promise<AuthenticatedUser>>
  >;
  let tokenVerifier: TokenVerifierPort;
  let guard: ShopfrontAuthGuard;

  beforeEach(() => {
    reflector = new Reflector();
    verifyAccessTokenMock = vi.fn<(token: string) => Promise<AuthenticatedUser>>();
    tokenVerifier = {
      verifyAccessToken: verifyAccessTokenMock,
    };
    guard = new ShopfrontAuthGuard(reflector, tokenVerifier);
  });

  it('allows access immediately when route is marked @Public()', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: unknown) => {
      return key === IS_PUBLIC_KEY;
    });

    const context = createMockExecutionContext({ headers: {} });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(verifyAccessTokenMock).not.toHaveBeenCalled();
  });

  it('allows @OptionalAuth() with user = null when Authorization header is absent', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: unknown) => {
      return key === IS_OPTIONAL_AUTH_KEY;
    });

    const request: MockRequest = { headers: {} };
    const context = createMockExecutionContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeNull();
    expect(verifyAccessTokenMock).not.toHaveBeenCalled();
  });

  it('attaches authenticated user on @OptionalAuth() when valid Bearer token is provided', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: unknown) => {
      return key === IS_OPTIONAL_AUTH_KEY;
    });

    const expectedUser: AuthenticatedUser = {
      userId: 'user-123',
      email: 'buyer@aemi.vn',
    };
    verifyAccessTokenMock.mockResolvedValueOnce(expectedUser);

    const request: MockRequest = {
      headers: { authorization: 'Bearer valid-token' },
    };
    const context = createMockExecutionContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual(expectedUser);
  });

  it('throws UnauthorizedException on @OptionalAuth() when invalid Bearer token is provided', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: unknown) => {
      return key === IS_OPTIONAL_AUTH_KEY;
    });
    verifyAccessTokenMock.mockRejectedValueOnce(new Error('invalid token'));

    const request: MockRequest = {
      headers: { authorization: 'Bearer bad-token' },
    };
    const context = createMockExecutionContext(request);

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException on protected route when Authorization header is missing', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);

    const request: MockRequest = { headers: {} };
    const context = createMockExecutionContext(request);

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException on protected route when Authorization scheme is not Bearer', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);

    const request: MockRequest = {
      headers: { authorization: 'Basic abc123' },
    };
    const context = createMockExecutionContext(request);

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException on protected route when token verification fails', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    verifyAccessTokenMock.mockRejectedValueOnce(new Error('expired'));

    const request: MockRequest = {
      headers: { authorization: 'Bearer expired-token' },
    };
    const context = createMockExecutionContext(request);

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('attaches authenticated user and returns true on protected route with valid Bearer token', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const expectedUser: AuthenticatedUser = {
      userId: 'user-456',
      email: 'shop@aemi.vn',
    };
    verifyAccessTokenMock.mockResolvedValueOnce(expectedUser);

    const request: MockRequest = {
      headers: { authorization: 'Bearer valid-jwt' },
    };
    const context = createMockExecutionContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual(expectedUser);
    expect(verifyAccessTokenMock).toHaveBeenCalledWith('valid-jwt');
  });

  it('throws UnauthorizedException when TOKEN_VERIFIER is not wired', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const guardWithoutVerifier = new ShopfrontAuthGuard(reflector, undefined);

    const request: MockRequest = {
      headers: { authorization: 'Bearer some-token' },
    };
    const context = createMockExecutionContext(request);

    await expect(guardWithoutVerifier.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });
});
