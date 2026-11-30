export const PASSWORD_MANAGEMENT_USE_CASE = Symbol('PASSWORD_MANAGEMENT_USE_CASE');

export interface SetOrChangePasswordInput {
  currentPassword?: string;
  newPassword: string;
  currentSessionId?: string;
}

export interface PasswordManagementUseCase {
  setOrChangePassword(userId: string, input: SetOrChangePasswordInput): Promise<void>;
}
