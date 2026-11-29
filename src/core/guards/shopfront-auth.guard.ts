import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedUser } from '../../common/decorators/current-user.decorator.js';
import { IS_OPTIONAL_AUTH_KEY } from '../../common/decorators/optional-auth.decorator.js';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator.js';

export const TOKEN_VERIFIER = Symbol('TOKEN_VERIFIER');

export interface TokenVerifierPort {
  verifyAccessToken(token: string): Promise<AuthenticatedUser>;
}

interface HttpRequestWithUser {
  headers: Record<string, string | string[] | undefined>;
  user?: AuthenticatedUser | null;
}

@Injectable()
export class ShopfrontAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(TOKEN_VERIFIER)
    private readonly tokenVerifier?: TokenVerifierPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets);
    if (isPublic) {
      return true;
    }

    const isOptionalAuth = this.reflector.getAllAndOverride<boolean>(IS_OPTIONAL_AUTH_KEY, targets);

    const request = context.switchToHttp().getRequest<HttpRequestWithUser>();
    const rawAuthHeader = request.headers.authorization;
    const authHeader = Array.isArray(rawAuthHeader) ? rawAuthHeader[0] : rawAuthHeader;

    if (!authHeader) {
      if (isOptionalAuth) {
        request.user = null;
        return true;
      }
      throw new UnauthorizedException('Missing authorization header');
    }

    const token = this.extractBearerToken(authHeader);
    if (!token) {
      throw new UnauthorizedException('Invalid authorization header');
    }

    if (!this.tokenVerifier) {
      throw new UnauthorizedException('Token verifier is not configured');
    }

    try {
      request.user = await this.tokenVerifier.verifyAccessToken(token);
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }

  private extractBearerToken(header: string): string | null {
    const [scheme, token, ...rest] = header.trim().split(/\s+/);
    if (rest.length > 0 || !scheme || !token || scheme.toLowerCase() !== 'bearer') {
      return null;
    }
    return token;
  }
}
