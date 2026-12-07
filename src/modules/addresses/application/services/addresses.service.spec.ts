import { describe, expect, it } from 'vitest';
import {
  AddressLimitExceededException,
  AddressNotFoundException,
  CannotUnsetDefaultAddressException,
} from '../exceptions/address.exception.js';
import type {
  AddressRecord,
  AddressesRepository,
  CreateAddressData,
  UpdateAddressData,
} from '../interfaces/outbound/addresses-repository.interface.js';
import { AddressesService, MAX_ADDRESSES_PER_USER } from './addresses.service.js';

class InMemoryAddressesRepository implements AddressesRepository {
  private readonly items: Array<AddressRecord & { deletedAt: Date | null }> = [];
  private seq = 0;

  private activeFor(userId: string) {
    return this.items.filter(item => item.userId === userId && item.deletedAt === null);
  }

  async findAllByUserId(userId: string): Promise<readonly AddressRecord[]> {
    return this.activeFor(userId).sort(
      (a, b) =>
        Number(b.isDefault) - Number(a.isDefault) || b.updatedAt.getTime() - a.updatedAt.getTime(),
    );
  }

  async findByIdAndUserId(id: string, userId: string): Promise<AddressRecord | null> {
    return this.activeFor(userId).find(item => item.id === id) ?? null;
  }

  async countByUserId(userId: string): Promise<number> {
    return this.activeFor(userId).length;
  }

  async createWithDefaultHandling(userId: string, data: CreateAddressData): Promise<AddressRecord> {
    if (data.isDefault) {
      for (const item of this.activeFor(userId)) {
        (item as { isDefault: boolean }).isDefault = false;
      }
    }
    this.seq += 1;
    const now = new Date(Date.now() + this.seq);
    const created = {
      id: `addr-${this.seq}`,
      userId,
      recipientName: data.recipientName,
      phone: data.phone,
      fullAddress: data.fullAddress,
      isDefault: data.isDefault,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.items.push(created);
    return created;
  }

  async updateWithDefaultHandling(
    id: string,
    userId: string,
    data: UpdateAddressData,
  ): Promise<AddressRecord | null> {
    const target = this.activeFor(userId).find(item => item.id === id);
    if (!target) {
      return null;
    }
    if (data.isDefault === true) {
      for (const item of this.activeFor(userId)) {
        (item as { isDefault: boolean }).isDefault = false;
      }
    }
    const mutable = target as {
      recipientName: string;
      phone: string;
      fullAddress: string;
      isDefault: boolean;
      updatedAt: Date;
    };
    if (data.recipientName !== undefined) mutable.recipientName = data.recipientName;
    if (data.phone !== undefined) mutable.phone = data.phone;
    if (data.fullAddress !== undefined) mutable.fullAddress = data.fullAddress;
    if (data.isDefault !== undefined) mutable.isDefault = data.isDefault;
    this.seq += 1;
    mutable.updatedAt = new Date(Date.now() + this.seq);
    return target;
  }

  async softDeleteAndPromoteDefault(id: string, userId: string): Promise<boolean> {
    const target = this.activeFor(userId).find(item => item.id === id);
    if (!target) {
      return false;
    }
    const wasDefault = target.isDefault;
    (target as { deletedAt: Date | null; isDefault: boolean }).deletedAt = new Date();
    (target as { isDefault: boolean }).isDefault = false;

    if (wasDefault) {
      const remaining = this.activeFor(userId).sort(
        (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime(),
      );
      if (remaining[0]) {
        (remaining[0] as { isDefault: boolean }).isDefault = true;
      }
    }
    return true;
  }
}

describe('AddressesService', () => {
  it('AC-2 & AC-3: địa chỉ đầu tiên tự mặc định; tạo địa chỉ mới isDefault=true sẽ tắt mặc định cũ', async () => {
    const service = new AddressesService(new InMemoryAddressesRepository());

    const first = await service.createAddress('u-1', {
      recipientName: 'Chị Lan',
      phone: '0901234567',
      fullAddress: '123 Nguyễn Huệ, Q1, TP.HCM',
      isDefault: false,
    });
    expect(first.isDefault).toBe(true);

    const second = await service.createAddress('u-1', {
      recipientName: 'Kho Quận 3',
      phone: '0909876543',
      fullAddress: '456 Võ Văn Tần, Q3, TP.HCM',
      isDefault: true,
    });
    expect(second.isDefault).toBe(true);

    const list = await service.listAddresses('u-1');
    expect(list.map(a => [a.id, a.isDefault])).toEqual([
      [second.id, true],
      [first.id, false],
    ]);
  });

  it('AC-4: chặn khi vượt quá 20 địa chỉ active cho 1 user', async () => {
    const service = new AddressesService(new InMemoryAddressesRepository());
    for (let i = 0; i < MAX_ADDRESSES_PER_USER; i += 1) {
      await service.createAddress('u-1', {
        recipientName: `Spa ${i}`,
        phone: '0901234567',
        fullAddress: `Địa chỉ ${i}`,
      });
    }

    await expect(
      service.createAddress('u-1', {
        recipientName: 'Vượt hạn mức',
        phone: '0901234567',
        fullAddress: 'Địa chỉ 21',
      }),
    ).rejects.toThrow(AddressLimitExceededException);
  });

  it('AC-5: PATCH/DELETE địa chỉ của user khác ném AddressNotFoundException', async () => {
    const service = new AddressesService(new InMemoryAddressesRepository());
    const created = await service.createAddress('u-1', {
      recipientName: 'Chị Lan',
      phone: '0901234567',
      fullAddress: '123 Nguyễn Huệ',
    });

    await expect(
      service.updateAddress(created.id, 'u-2', { recipientName: 'Hacker' }),
    ).rejects.toThrow(AddressNotFoundException);
    await expect(service.deleteAddress(created.id, 'u-2')).rejects.toThrow(
      AddressNotFoundException,
    );
  });

  it('AC-6: xóa địa chỉ mặc định tự promote địa chỉ mới nhất còn lại', async () => {
    const service = new AddressesService(new InMemoryAddressesRepository());
    const first = await service.createAddress('u-1', {
      recipientName: 'Địa chỉ 1',
      phone: '0901111111',
      fullAddress: 'Số 1',
    });
    const second = await service.createAddress('u-1', {
      recipientName: 'Địa chỉ 2',
      phone: '0902222222',
      fullAddress: 'Số 2',
      isDefault: false,
    });

    await service.deleteAddress(first.id, 'u-1');
    const remaining = await service.listAddresses('u-1');
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.id).toBe(second.id);
    expect(remaining[0]?.isDefault).toBe(true);
  });

  it('AC-8: không cho tắt trực tiếp isDefault=false trên địa chỉ đang mặc định; địa chỉ không mặc định vẫn PATCH isDefault=false được', async () => {
    const service = new AddressesService(new InMemoryAddressesRepository());
    const first = await service.createAddress('u-1', {
      recipientName: 'Địa chỉ mặc định',
      phone: '0901111111',
      fullAddress: 'Số 1',
    });
    const second = await service.createAddress('u-1', {
      recipientName: 'Địa chỉ phụ',
      phone: '0902222222',
      fullAddress: 'Số 2',
      isDefault: false,
    });

    await expect(service.updateAddress(first.id, 'u-1', { isDefault: false })).rejects.toThrow(
      CannotUnsetDefaultAddressException,
    );

    const updatedSecond = await service.updateAddress(second.id, 'u-1', {
      recipientName: 'Địa chỉ phụ mới',
      isDefault: false,
    });
    expect(updatedSecond.recipientName).toBe('Địa chỉ phụ mới');
    expect(updatedSecond.isDefault).toBe(false);
  });
});
