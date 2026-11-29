export class UserSuspendedException extends Error {
  readonly userId?: string;

  constructor(userId?: string) {
    super(userId ? `User account ${userId} is suspended` : 'User account is suspended');
    this.name = 'UserSuspendedException';
    this.userId = userId;
  }
}
