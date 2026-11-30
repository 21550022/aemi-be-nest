import { PasswordHasher } from '@nestjs/authentication';
import type { DataSource } from 'typeorm';
import {
  AuthDemoUserSeeder,
  DEMO_SHOPFRONT_DISPLAY_NAME,
  DEMO_SHOPFRONT_EMAIL,
  DEMO_SHOPFRONT_PASSWORD,
} from './auth-demo-user.seeder.js';

describe('AuthDemoUserSeeder', () => {
  it('upserts the demo shopfront user and PASSWORD identity with a valid scrypt hash', async () => {
    const queryMock = vi
      .fn()
      .mockResolvedValueOnce([{ id: 'user-uuid-1' }])
      .mockResolvedValueOnce([]);
    const dataSource = { query: queryMock } as unknown as DataSource;

    const seeder = new AuthDemoUserSeeder();
    await seeder.run(dataSource);

    expect(queryMock).toHaveBeenCalledTimes(2);

    const [userSql, userParams] = queryMock.mock.calls[0] as [string, unknown[]];
    expect(userSql).toContain('INSERT INTO "users"');
    expect(userSql).toContain('ON CONFLICT ("email") DO UPDATE');
    expect(userParams).toEqual([DEMO_SHOPFRONT_EMAIL, true, DEMO_SHOPFRONT_DISPLAY_NAME, 'ACTIVE']);

    const [identitySql, identityParams] = queryMock.mock.calls[1] as [string, unknown[]];
    expect(identitySql).toContain('INSERT INTO "auth_identities"');
    expect(identitySql).toContain('ON CONFLICT ("provider", "provider_subject") DO UPDATE');
    expect(identityParams[0]).toBe('user-uuid-1');
    expect(identityParams[1]).toBe('PASSWORD');
    expect(identityParams[2]).toBe(DEMO_SHOPFRONT_EMAIL);

    const secretHash = identityParams[3] as string;
    expect(secretHash).toMatch(/^\$scrypt\$/);

    const hasher = new PasswordHasher();
    await expect(hasher.verify(DEMO_SHOPFRONT_PASSWORD, secretHash)).resolves.toBe(true);
  });

  it('throws if the user upsert does not return an id', async () => {
    const queryMock = vi.fn().mockResolvedValueOnce([]);
    const dataSource = { query: queryMock } as unknown as DataSource;

    const seeder = new AuthDemoUserSeeder();
    await expect(seeder.run(dataSource)).rejects.toThrow('Failed to upsert demo shopfront user');
  });
});
