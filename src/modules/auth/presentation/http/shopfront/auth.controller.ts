import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
} from '../../../../../common/decorators/current-user.decorator.js';
import { Public } from '../../../../../common/decorators/public.decorator.js';
import { UserSuspendedException } from '../../../../users/domain/exceptions/user-suspended.exception.js';
import { AuthenticateService } from '../../../application/services/authenticate.service.js';
import { PasswordManagementService } from '../../../application/services/password-management.service.js';
import { SessionService } from '../../../application/services/session.service.js';
import { AuthProvider } from '../../../domain/enums/auth-provider.enum.js';
import {
  CurrentPasswordRequiredException,
  InvalidAuthIdentityException,
  InvalidCredentialsException,
  InvalidRefreshTokenException,
  RefreshTokenReuseDetectedException,
  UnsupportedAuthProviderException,
  UnverifiedProviderEmailException,
} from '../../../domain/exceptions/auth.exception.js';
import { AuthResponseDto, CurrentUserDto } from './dto/auth-response.dto.js';
import { GoogleLoginDto } from './dto/google-login.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { LogoutDto } from './dto/logout.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { SetPasswordDto } from './dto/set-password.dto.js';

@ApiTags('shopfront/auth')
@Controller('api/v1/shopfront/auth')
export class AuthController {
  constructor(
    private readonly authenticateService: AuthenticateService,
    private readonly sessionService: SessionService,
    private readonly passwordManagementService: PasswordManagementService,
  ) {}

  @Public()
  @Post('google')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in or auto-register using a Google ID token' })
  @ApiOkResponse({ type: AuthResponseDto })
  googleLogin(@Body() dto: GoogleLoginDto): Promise<AuthResponseDto> {
    return this.execute(() =>
      this.authenticateService.authenticate(AuthProvider.GOOGLE, {
        idToken: dto.idToken,
      }),
    );
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in using email and password' })
  @ApiOkResponse({ type: AuthResponseDto })
  login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.execute(() =>
      this.authenticateService.authenticate(AuthProvider.PASSWORD, {
        email: dto.email,
        password: dto.password,
      }),
    );
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue a new token pair' })
  @ApiOkResponse({ type: AuthResponseDto })
  refresh(@Body() dto: RefreshTokenDto): Promise<AuthResponseDto> {
    return this.execute(() => this.sessionService.refresh(dto.refreshToken));
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke the current refresh token session' })
  @ApiNoContentResponse()
  logout(@Body() dto: LogoutDto): Promise<void> {
    return this.execute(() => this.sessionService.logout(dto.refreshToken));
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Get the authenticated user profile' })
  @ApiOkResponse({ type: CurrentUserDto })
  me(@CurrentUser() user: AuthenticatedUser): Promise<CurrentUserDto> {
    return this.execute(() => this.sessionService.getCurrentUser(user.userId));
  }

  @ApiBearerAuth()
  @Put('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Set an initial password or change the existing password' })
  @ApiNoContentResponse()
  setPassword(@CurrentUser() user: AuthenticatedUser, @Body() dto: SetPasswordDto): Promise<void> {
    return this.execute(() =>
      this.passwordManagementService.setOrChangePassword(user.userId, {
        currentPassword: dto.currentPassword,
        newPassword: dto.newPassword,
      }),
    );
  }

  private async execute<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof UserSuspendedException) {
        throw new ForbiddenException(error.message);
      }
      if (
        error instanceof CurrentPasswordRequiredException ||
        error instanceof InvalidAuthIdentityException ||
        error instanceof UnsupportedAuthProviderException
      ) {
        throw new BadRequestException(error.message);
      }
      if (
        error instanceof InvalidCredentialsException ||
        error instanceof UnverifiedProviderEmailException ||
        error instanceof InvalidRefreshTokenException ||
        error instanceof RefreshTokenReuseDetectedException
      ) {
        throw new UnauthorizedException(error.message);
      }
      throw error;
    }
  }
}
