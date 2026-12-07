export const ADDRESSES_REPOSITORY = Symbol('ADDRESSES_REPOSITORY');

export interface AddressRecord {
  readonly id: string;
  readonly userId: string;
  readonly recipientName: string;
  readonly phone: string;
  readonly fullAddress: string;
  readonly isDefault: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateAddressData {
  readonly recipientName: string;
  readonly phone: string;
  readonly fullAddress: string;
  readonly isDefault: boolean;
}

export interface UpdateAddressData {
  readonly recipientName?: string;
  readonly phone?: string;
  readonly fullAddress?: string;
  readonly isDefault?: boolean;
}

export interface AddressesRepository {
  findAllByUserId(userId: string): Promise<readonly AddressRecord[]>;
  findByIdAndUserId(id: string, userId: string): Promise<AddressRecord | null>;
  countByUserId(userId: string): Promise<number>;
  createWithDefaultHandling(userId: string, data: CreateAddressData): Promise<AddressRecord>;
  updateWithDefaultHandling(
    id: string,
    userId: string,
    data: UpdateAddressData,
  ): Promise<AddressRecord | null>;
  softDeleteAndPromoteDefault(id: string, userId: string): Promise<boolean>;
}
