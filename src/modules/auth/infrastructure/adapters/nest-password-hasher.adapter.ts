import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import type { PasswordHasherPort } from '../../application/interfaces/outbound/password-hasher.interface.js';

@Injectable()
export class NestPasswordHasherAdapter implements PasswordHasherPort {
  private readonly passwordHasher = new PasswordHasher();

  async hash(plainPassword: string): Promise<string> {
    return this.passwordHasher.hash(plainPassword);
  }

  async verify(plainPassword: string, hash: string): Promise<boolean> {
    return this.passwordHasher.verify(plainPassword, hash || undefined);
  }
}
