/** Rol de un usuario del personal del hotel. */
export enum Role {
  ADMIN = 'admin',
  RECEPTIONIST = 'receptionist',
}

/** Roles que pueden usar las pantallas de recepción. */
export const STAFF_ROLES: readonly Role[] = [Role.ADMIN, Role.RECEPTIONIST];
