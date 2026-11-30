import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { UserStatus } from '../../../../users/domain/enums/user-status.enum.js';
import { UserSuspendedException } from '../../../../users/domain/exceptions/user-suspended.exception.js';
import type {
  AuthenticateResult,
  AuthenticateUseCase,
} from '../../../application/interfaces/inbound/authenticate.interface.js';
import type { PasswordManagementUseCase } from '../../../application/interfaces/inbound/password-management.interface.js';
import type {
  CurrentUserProfile,
  SessionUseCase,
} from '../../../application/interfaces/inbound/session.interface.js';
import { AuthProvider } from '../../../domain/enums/auth-provider.enum.js';
import {
  CurrentPasswordRequiredException,
  InvalidCredentialsException,
  RefreshTokenReuseDetectedException,
} from '../../../domain/exceptions/auth.exception.js';
import { AuthController } from './auth.controller.js';

describe('AuthController', () => {
  let authenticateMock: ReturnType<typeof vi.fn<AuthenticateUseCase['authenticate']>>;
  let refreshMock: ReturnType<typeof vi.fn<SessionUseCase['refresh']>>;
  let logoutMock: ReturnType<typeof vi.fn<SessionUseCase['logout']>>;
  let getCurrentUserMock: ReturnType<typeof vi.fn<SessionUseCase['getCurrentUser']>>;
  let setOrChangePasswordMock: ReturnType<
    typeof vi.fn<PasswordManagementUseCase['setOrChangePassword']>
  >;
  let controller: AuthController;

  const sampleAuthResult: AuthenticateResult = {
    accessToken: 'access-123',
    refreshToken: 'refresh-123',
    expiresIn: 900,
    user: {
      id: 'user-1',
      email: 'buyer@aemi.vn',
      displayName: 'Buyer Demo',
      avatarUrl: null,
    },
  };

  const sampleProfile: CurrentUserProfile = {
    id: 'user-1',
    email: 'buyer@aemi.vn',
    emailVerified: true,
    displayName: 'Buyer Demo',
    avatarUrl: null,
    status: UserStatus.ACTIVE,
    hasPassword: true,
  };

  beforeEach(() => {
    authenticateMock = vi
      .fn<AuthenticateUseCase['authenticate']>()
      .mockResolvedValue(sampleAuthResult);
    refreshMock = vi.fn<SessionUseCase['refresh']>().mockResolvedValue(sampleAuthResult);
    logoutMock = vi.fn<SessionUseCase['logout']>().mockResolvedValue(undefined);
    getCurrentUserMock = vi.fn<SessionUseCase['getCurrentUser']>().mockResolvedValue(sampleProfile);
    setOrChangePasswordMock = vi
      .fn<PasswordManagementUseCase['setOrChangePassword']>()
      .mockResolvedValue(undefined);

    controller = new AuthController(
      { authenticate: authenticateMock },
      { refresh: refreshMock, logout: logoutMock, getCurrentUser: getCurrentUserMock },
      { setOrChangePassword: setOrChangePasswordMock },
    );
  });

  it('delegates googleLogin to AuthenticateUseCase with GOOGLE provider', async () => {
    const result = await controller.googleLogin({ idToken: 'google-id-token' });

    expect(authenticateMock).toHaveBeenCalledWith(AuthProvider.GOOGLE, {
      idToken: 'google-id-token',
    });
    expect(result).toEqual(sampleAuthResult);
  });

  it('delegates login to AuthenticateUseCase with PASSWORD provider', async () => {
    const result = await controller.login({
      email: 'buyer@aemi.vn',
      password: 'Password123!',
    });

    expect(authenticateMock).toHaveBeenCalledWith(AuthProvider.PASSWORD, {
      email: 'buyer@aemi.vn',
      password: 'Password123!',
    });
    expect(result).toEqual(sampleAuthResult);
  });

  it('delegates refresh, logout, me, and setPassword to SessionUseCase and PasswordManagementUseCase', async () => {
    await expect(controller.refresh({ refreshToken: 'rt-1' })).resolves.toEqual(sampleAuthResult);
    expect(refreshMock).toHaveBeenCalledWith('rt-1');

    await expect(controller.logout({ refreshToken: 'rt-1' })).resolves.toBeUndefined();
    expect(logoutMock).toHaveBeenCalledWith('rt-1');

    await expect(controller.me({ userId: 'user-1', email: 'buyer@aemi.vn' })).resolves.toEqual(
      sampleProfile,
    );
    expect(getCurrentUserMock).toHaveBeenCalledWith('user-1');

    await expect(
      controller.setPassword(
        { userId: 'user-1', email: 'buyer@aemi.vn' },
        { currentPassword: 'old-password', newPassword: 'new-password' },
      ),
    ).resolves.toBeUndefined();
    expect(setOrChangePasswordMock).toHaveBeenCalledWith('user-1', {
      currentPassword: 'old-password',
      newPassword: 'new-password',
    });
  });

  it('maps domain exceptions to HTTP 403, 400, and 401 exceptions', async () => {
    authenticateMock.mockRejectedValueOnce(new UserSuspendedException());
    await expect(controller.login({ email: 'a@b.vn', password: '123' })).rejects.toThrow(
      ForbiddenException,
    );

    setOrChangePasswordMock.mockRejectedValueOnce(new CurrentPasswordRequiredException());
    await expect(
      controller.setPassword(
        { userId: 'user-1', email: 'a@b.vn' },
        { newPassword: 'new-password' },
      ),
    ).rejects.toThrow(BadRequestException);

    authenticateMock.mockRejectedValueOnce(new InvalidCredentialsException());
    await expect(controller.login({ email: 'a@b.vn', password: '123' })).rejects.toThrow(
      UnauthorizedException,
    );

    refreshMock.mockRejectedValueOnce(new RefreshTokenReuseDetectedException());
    await expect(controller.refresh({ refreshToken: 'reused-rt' })).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
