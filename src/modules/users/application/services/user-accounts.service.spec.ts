import { UserStatus } from '../../domain/enums/user-status.enum.js';
import { UserSuspendedException } from '../../domain/exceptions/user-suspended.exception.js';
import { User } from '../../domain/models/user.model.js';
import type { UserRepository } from '../interfaces/outbound/user-repository.interface.js';
import { UserAccountsService } from './user-accounts.service.js';

class InMemoryUserRepository implements UserRepository {
  private readonly usersById = new Map<string, User>();

  async findById(id: string): Promise<User | null> {
    return this.usersById.get(id) ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = User.normalizeEmail(email);
    for (const user of this.usersById.values()) {
      if (user.email === normalized) {
        return user;
      }
    }
    return null;
  }

  async save(user: User): Promise<User> {
    this.usersById.set(user.id, user);
    return user;
  }
}

describe('UserAccountsService', () => {
  let repository: InMemoryUserRepository;
  let service: UserAccountsService;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
    service = new UserAccountsService(repository);
  });

  describe('createFromVerifiedIdentity', () => {
    it('creates an active user with normalized lowercase email and persists it', async () => {
      const created = await service.createFromVerifiedIdentity({
        email: '  Buyer.Demo@AEMI.VN  ',
        emailVerified: true,
        displayName: '  Aemi Buyer  ',
        avatarUrl: 'https://example.com/avatar.png',
      });

      expect(created.id).toBeTruthy();
      expect(created.email).toBe('buyer.demo@aemi.vn');
      expect(created.emailVerified).toBe(true);
      expect(created.displayName).toBe('Aemi Buyer');
      expect(created.avatarUrl).toBe('https://example.com/avatar.png');
      expect(created.status).toBe(UserStatus.ACTIVE);
      expect(created.isActive()).toBe(true);

      const persisted = await repository.findById(created.id);
      expect(persisted).toEqual(created);
    });

    it('defaults avatarUrl to null when omitted', async () => {
      const created = await service.createFromVerifiedIdentity({
        email: 'noavatar@aemi.vn',
        emailVerified: true,
        displayName: 'No Avatar',
      });

      expect(created.avatarUrl).toBeNull();
    });
  });

  describe('findByEmail', () => {
    it('normalizes email to lowercase before querying repository', async () => {
      const findByEmailSpy = vi.spyOn(repository, 'findByEmail');
      const created = await service.createFromVerifiedIdentity({
        email: 'shop@aemi.vn',
        emailVerified: true,
        displayName: 'Shop User',
      });

      const found = await service.findByEmail('  SHOP@AEMI.VN ');

      expect(findByEmailSpy).toHaveBeenCalledWith('shop@aemi.vn');
      expect(found).toEqual(created);
    });

    it('returns null when no user matches email', async () => {
      const found = await service.findByEmail('missing@aemi.vn');
      expect(found).toBeNull();
    });
  });

  describe('findById', () => {
    it('returns user when found and null when missing', async () => {
      const created = await service.createFromVerifiedIdentity({
        email: 'id-check@aemi.vn',
        emailVerified: true,
        displayName: 'Id Check',
      });

      await expect(service.findById(created.id)).resolves.toEqual(created);
      await expect(service.findById('00000000-0000-0000-0000-000000000000')).resolves.toBeNull();
    });
  });

  describe('User domain status invariants', () => {
    it('detects suspended user and throws UserSuspendedException on ensureActive()', () => {
      const suspended = User.reconstitute({
        id: '11111111-1111-1111-1111-111111111111',
        email: 'SUSPENDED@AEMI.VN',
        emailVerified: true,
        displayName: 'Suspended User',
        avatarUrl: null,
        status: UserStatus.SUSPENDED,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      });

      expect(suspended.email).toBe('suspended@aemi.vn');
      expect(suspended.isActive()).toBe(false);
      expect(() => suspended.ensureActive()).toThrow(UserSuspendedException);
    });
  });
});
