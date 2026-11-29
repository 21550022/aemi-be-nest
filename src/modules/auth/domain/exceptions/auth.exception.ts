export abstract class AuthException extends Error {
  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidAuthIdentityException extends AuthException {
  constructor(message: string) {
    super(message);
  }
}

export class InvalidCredentialsException extends AuthException {
  constructor(message = 'Invalid credentials') {
    super(message);
  }
}

export class UnverifiedProviderEmailException extends AuthException {
  constructor(message = 'Provider email is not verified') {
    super(message);
  }
}

export class InvalidRefreshTokenException extends AuthException {
  constructor(message = 'Invalid or expired refresh token') {
    super(message);
  }
}

export class RefreshTokenReuseDetectedException extends AuthException {
  constructor(message = 'Refresh token reuse detected') {
    super(message);
  }
}

export class CurrentPasswordRequiredException extends AuthException {
  constructor(message = 'Current password is required to change password') {
    super(message);
  }
}

export class UnsupportedAuthProviderException extends AuthException {
  constructor(provider: string) {
    super(`Unsupported auth provider: ${provider}`);
  }
}
