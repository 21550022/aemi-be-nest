export const GOOGLE_TOKEN_VERIFIER = Symbol('GOOGLE_TOKEN_VERIFIER');

export interface GoogleTokenClaims {
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string | null;
  picture?: string | null;
}

export interface GoogleTokenVerifierPort {
  verifyIdToken(idToken: string): Promise<GoogleTokenClaims>;
}
