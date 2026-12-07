import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type {
  AddressRecord,
  AddressesRepository,
  CreateAddressData,
  UpdateAddressData,
} from '../../../application/interfaces/outbound/addresses-repository.interface.js';
import { AddressEntity } from '../entities/address.entity.js';

@Injectable()
export class TypeormAddressesRepository implements AddressesRepository {
  constructor(
    @InjectRepository(AddressEntity)
    private readonly addressRepo: Repository<AddressEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findAllByUserId(userId: string): Promise<readonly AddressRecord[]> {
    return this.addressRepo.find({
      where: { userId },
      order: { isDefault: 'DESC', updatedAt: 'DESC' },
    });
  }

  async findByIdAndUserId(id: string, userId: string): Promise<AddressRecord | null> {
    return this.addressRepo.findOne({
      where: { id, userId },
    });
  }

  async countByUserId(userId: string): Promise<number> {
    return this.addressRepo.count({
      where: { userId },
    });
  }

  async createWithDefaultHandling(userId: string, data: CreateAddressData): Promise<AddressRecord> {
    return this.dataSource.transaction(async manager => {
      const repo = manager.getRepository(AddressEntity);

      if (data.isDefault) {
        await repo.update({ userId, isDefault: true }, { isDefault: false });
      }

      const entity = repo.create({
        userId,
        recipientName: data.recipientName,
        phone: data.phone,
        fullAddress: data.fullAddress,
        isDefault: data.isDefault,
      });

      return repo.save(entity);
    });
  }

  async updateWithDefaultHandling(
    id: string,
    userId: string,
    data: UpdateAddressData,
  ): Promise<AddressRecord | null> {
    return this.dataSource.transaction(async manager => {
      const repo = manager.getRepository(AddressEntity);
      const existing = await repo.findOne({ where: { id, userId } });

      if (!existing) {
        return null;
      }

      if (data.isDefault === true) {
        await repo.update({ userId, isDefault: true }, { isDefault: false });
      }

      if (data.recipientName !== undefined) existing.recipientName = data.recipientName;
      if (data.phone !== undefined) existing.phone = data.phone;
      if (data.fullAddress !== undefined) existing.fullAddress = data.fullAddress;
      if (data.isDefault !== undefined) existing.isDefault = data.isDefault;

      return repo.save(existing);
    });
  }

  async softDeleteAndPromoteDefault(id: string, userId: string): Promise<boolean> {
    return this.dataSource.transaction(async manager => {
      const repo = manager.getRepository(AddressEntity);
      const existing = await repo.findOne({ where: { id, userId } });

      if (!existing) {
        return false;
      }

      const wasDefault = existing.isDefault;
      if (wasDefault) {
        existing.isDefault = false;
        await repo.save(existing);
      }

      await repo.softDelete({ id, userId });

      if (wasDefault) {
        const nextDefault = await repo.findOne({
          where: { userId },
          order: { updatedAt: 'DESC' },
        });
        if (nextDefault) {
          nextDefault.isDefault = true;
          await repo.save(nextDefault);
        }
      }

      return true;
    });
  }
}
