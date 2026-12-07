export class AddressNotFoundException extends Error {
  constructor(id: string) {
    super(`Address not found: ${id}`);
    this.name = 'AddressNotFoundException';
  }
}

export class AddressLimitExceededException extends Error {
  constructor(maxAddresses: number) {
    super(`Address limit exceeded (max ${maxAddresses} addresses per user)`);
    this.name = 'AddressLimitExceededException';
  }
}
