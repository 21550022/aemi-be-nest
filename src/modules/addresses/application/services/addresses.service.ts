import { Inject, Injectable } from '@nestjs/common';
import {
  AddressLimitExceededException,
  AddressNotFoundException,
  CannotUnsetDefaultAddressException,
} from '../exceptions/address.exception.js';
import {
  ADDRESSES_REPOSITORY,
  type AddressRecord,
  type AddressesRepository,
  type CreateAddressData,
  type UpdateAddressData,
} from '../interfaces/outbound/addresses-repository.interface.js';

export const MAX_ADDRESSES_PER_USER = 20;

export interface CreateAddressInput {
  readonly recipientName: string;
  readonly phone: string;
  readonly fullAddress: string;
  readonly isDefault?: boolean;
}

export interface UpdateAddressInput {
  readonly recipientName?: string;
  readonly phone?: string;
  readonly fullAddress?: string;
  readonly isDefault?: boolean;
}

@Injectable()
export class AddressesService {
  constructor(
    @Inject(ADDRESSES_REPOSITORY)
    private readonly addressesRepository: AddressesRepository,
  ) {}

  async listAddresses(userId: string): Promise<readonly AddressRecord[]> {
    return this.addressesRepository.findAllByUserId(userId);
  }

  async getAddressById(id: string, userId: string): Promise<AddressRecord> {
    const address = await this.addressesRepository.findByIdAndUserId(id, userId);
    if (!address) {
      throw new AddressNotFoundException(id);
    }
    return address;
  }

  async createAddress(userId: string, input: CreateAddressInput): Promise<AddressRecord> {
    const activeCount = await this.addressesRepository.countByUserId(userId);
    if (activeCount >= MAX_ADDRESSES_PER_USER) {
      throw new AddressLimitExceededException(MAX_ADDRESSES_PER_USER);
    }

    const shouldBeDefault = activeCount === 0 || input.isDefault === true;
    const data: CreateAddressData = {
      recipientName: input.recipientName.trim(),
      phone: input.phone.trim(),
      fullAddress: input.fullAddress.trim(),
      isDefault: shouldBeDefault,
    };

    return this.addressesRepository.createWithDefaultHandling(userId, data);
  }

  async updateAddress(
    id: string,
    userId: string,
    input: UpdateAddressInput,
  ): Promise<AddressRecord> {
    if (input.isDefault === false) {
      const existing = await this.addressesRepository.findByIdAndUserId(id, userId);
      if (!existing) {
        throw new AddressNotFoundException(id);
      }
      if (existing.isDefault) {
        throw new CannotUnsetDefaultAddressException();
      }
    }

    const data: UpdateAddressData = {
      recipientName: input.recipientName?.trim(),
      phone: input.phone?.trim(),
      fullAddress: input.fullAddress?.trim(),
      isDefault: input.isDefault,
    };

    const updated = await this.addressesRepository.updateWithDefaultHandling(id, userId, data);
    if (!updated) {
      throw new AddressNotFoundException(id);
    }

    return updated;
  }

  async deleteAddress(id: string, userId: string): Promise<void> {
    const deleted = await this.addressesRepository.softDeleteAndPromoteDefault(id, userId);
    if (!deleted) {
      throw new AddressNotFoundException(id);
    }
  }
}
