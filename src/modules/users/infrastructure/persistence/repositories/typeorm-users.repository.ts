import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { UserRepository } from '../../../application/interfaces/outbound/user-repository.interface.js';
import { User } from '../../../domain/models/user.model.js';
import { UserEntity } from '../entities/user.entity.js';
import { UserMapper } from '../mappers/user.mapper.js';

@Injectable()
export class TypeOrmUsersRepository implements UserRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly repository: Repository<UserEntity>,
    private readonly mapper: UserMapper,
  ) {}

  async findById(id: string): Promise<User | null> {
    const entity = await this.repository.findOne({ where: { id } });
    return entity ? this.mapper.toDomain(entity) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalizedEmail = User.normalizeEmail(email);
    const entity = await this.repository.findOne({ where: { email: normalizedEmail } });
    return entity ? this.mapper.toDomain(entity) : null;
  }

  async save(user: User): Promise<User> {
    const entity = this.mapper.toPersistence(user);
    const saved = await this.repository.save(entity);
    return this.mapper.toDomain(saved);
  }
}
