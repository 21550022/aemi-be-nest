import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShopfrontAuthGuard, TOKEN_VERIFIER } from '../../core/guards/shopfront-auth.guard.js';
import { UsersModule } from '../users/users.module.js';
import { AUTHENTICATE_USE_CASE } from './application/interfaces/inbound/authenticate.interface.js';
import { PASSWORD_MANAGEMENT_USE_CASE } from './application/interfaces/inbound/password-management.interface.js';
import { SESSION_USE_CASE } from './application/interfaces/inbound/session.interface.js';
import { AUTH_IDENTITY_REPOSITORY } from './application/interfaces/outbound/auth-identity-repository.interface.js';
import { AUTH_SESSION_REPOSITORY } from './application/interfaces/outbound/auth-session-repository.interface.js';
import { AUTH_STRATEGIES } from './application/interfaces/outbound/auth-strategy.interface.js';
import { GOOGLE_TOKEN_VERIFIER } from './application/interfaces/outbound/google-token-verifier.interface.js';
import { PASSWORD_HASHER } from './application/interfaces/outbound/password-hasher.interface.js';
import { TOKEN_PROVIDER } from './application/interfaces/outbound/token-provider.interface.js';
import { AuthStrategyRegistry } from './application/services/auth-strategy.registry.js';
import { AuthenticateService } from './application/services/authenticate.service.js';
import { PasswordManagementService } from './application/services/password-management.service.js';
import { SessionService } from './application/services/session.service.js';
import { GoogleAuthStrategy } from './infrastructure/adapters/google-auth.strategy.js';
import { GoogleIdTokenAdapter } from './infrastructure/adapters/google-id-token.adapter.js';
import { JwtTokenProviderAdapter } from './infrastructure/adapters/jwt-token-provider.adapter.js';
import { NestPasswordHasherAdapter } from './infrastructure/adapters/nest-password-hasher.adapter.js';
import { PasswordAuthStrategy } from './infrastructure/adapters/password-auth.strategy.js';
import { AuthIdentityEntity } from './infrastructure/persistence/entities/auth-identity.entity.js';
import { AuthSessionEntity } from './infrastructure/persistence/entities/auth-session.entity.js';
import { AuthIdentityMapper } from './infrastructure/persistence/mappers/auth-identity.mapper.js';
import { AuthSessionMapper } from './infrastructure/persistence/mappers/auth-session.mapper.js';
import { TypeOrmAuthIdentitiesRepository } from './infrastructure/persistence/repositories/typeorm-auth-identities.repository.js';
import { TypeOrmAuthSessionsRepository } from './infrastructure/persistence/repositories/typeorm-auth-sessions.repository.js';
import { AuthController } from './presentation/http/shopfront/auth.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([AuthIdentityEntity, AuthSessionEntity]), UsersModule],
  controllers: [AuthController],
  providers: [
    AuthIdentityMapper,
    AuthSessionMapper,
    {
      provide: AUTH_IDENTITY_REPOSITORY,
      useClass: TypeOrmAuthIdentitiesRepository,
    },
    {
      provide: AUTH_SESSION_REPOSITORY,
      useClass: TypeOrmAuthSessionsRepository,
    },
    {
      provide: PASSWORD_HASHER,
      useClass: NestPasswordHasherAdapter,
    },
    JwtTokenProviderAdapter,
    {
      provide: TOKEN_PROVIDER,
      useExisting: JwtTokenProviderAdapter,
    },
    {
      provide: TOKEN_VERIFIER,
      useExisting: JwtTokenProviderAdapter,
    },
    {
      provide: GOOGLE_TOKEN_VERIFIER,
      useClass: GoogleIdTokenAdapter,
    },
    GoogleAuthStrategy,
    PasswordAuthStrategy,
    {
      provide: AUTH_STRATEGIES,
      useFactory: (google: GoogleAuthStrategy, password: PasswordAuthStrategy) => [
        google,
        password,
      ],
      inject: [GoogleAuthStrategy, PasswordAuthStrategy],
    },
    AuthStrategyRegistry,
    {
      provide: AUTHENTICATE_USE_CASE,
      useClass: AuthenticateService,
    },
    {
      provide: SESSION_USE_CASE,
      useClass: SessionService,
    },
    {
      provide: PASSWORD_MANAGEMENT_USE_CASE,
      useClass: PasswordManagementService,
    },
    {
      provide: APP_GUARD,
      useClass: ShopfrontAuthGuard,
    },
  ],
  exports: [AUTHENTICATE_USE_CASE, SESSION_USE_CASE, PASSWORD_MANAGEMENT_USE_CASE, TOKEN_VERIFIER],
})
export class AuthModule {}
