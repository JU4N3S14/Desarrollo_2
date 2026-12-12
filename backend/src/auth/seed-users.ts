import { Role } from './role.enum';

export interface SeedUser {
  email: string;
  name: string;
  password: string;
  role: Role;
}

/**
 * Usuarios que crea la migración inicial. Las contraseñas por defecto son solo
 * para desarrollo: en otro entorno se definen SEED_ADMIN_PASSWORD y
 * SEED_RECEPTION_PASSWORD antes de correr las migraciones.
 */
export const DEFAULT_SEED_USERS: readonly SeedUser[] = [
  {
    email: 'admin@hotelbahia.com',
    name: 'Administrador',
    password: process.env.SEED_ADMIN_PASSWORD || 'Admin123*',
    role: Role.ADMIN,
  },
  {
    email: 'recepcion@hotelbahia.com',
    name: 'Recepción',
    password: process.env.SEED_RECEPTION_PASSWORD || 'Recepcion123*',
    role: Role.RECEPTIONIST,
  },
];
