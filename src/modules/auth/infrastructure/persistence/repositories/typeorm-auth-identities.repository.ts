import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { AuthIdentityRepository } from '../../../application/interfaces/outbound/auth-identity-repository.interface.js';
import { AuthProvider } from '../../../domain/enums/auth-provider.enum.js';
import type { AuthIdentity } from '../../../domain/models/auth-identity.model.js';
import { AuthIdentityEntity } from '../entities/auth-identity.entity.js';
import { AuthIdentityMapper } from '../mappers/auth-identity.mapper.js';

@Injectable()
export class TypeOrmAuthIdentitiesRepository implements AuthIdentityRepository {
  constructor(
    @InjectRepository(AuthIdentityEntity)
    private readonly repository: Repository<AuthIdentityEntity>,
    private readonly mapper: AuthIdentityMapper,
  ) {}

  async findByProviderAndSubject(
    provider: AuthProvider,
    providerSubject: string,
  ): Promise<AuthIdentity | null> {
    const normalizedSubject =
      provider === AuthProvider.PASSWORD
        ? providerSubject.trim().toLowerCase()
        : providerSubject.trim();

    const entity = await this.repository.findOne({
      where: { provider, providerSubject: normalizedSubject },
    });
    return entity ? this.mapper.toDomain(entity) : null;
  }

  async findByUserIdAndProvider(
    userId: string,
    provider: AuthProvider,
  ): Promise<AuthIdentity | null> {
    const entity = await this.repository.findOne({ where: { userId, provider } });
    return entity ? this.mapper.toDomain(entity) : null;
  }

  async findByUserId(userId: string): Promise<AuthIdentity[]> {
    const entities = await this.repository.find({ where: { userId } });
    return entities.map(entity => this.mapper.toDomain(entity));
  }

  async save(identity: AuthIdentity): Promise<AuthIdentity> {
    const entity = this.mapper.toPersistence(identity);
    const saved = await this.repository.save(entity);
    return this.mapper.toDomain(saved);
  }
}
