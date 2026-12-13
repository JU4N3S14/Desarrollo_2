import { AuthUser, Role } from '../app/core/models';

/** Token con la forma de un JWT; vence en los segundos indicados. */
export function fakeToken(expiresInSeconds = 3600): string {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + expiresInSeconds }));
  return `cabecera.${payload}.firma`;
}

export const ADMIN: AuthUser = {
  id: 1,
  email: 'admin@hotelbahia.com',
  name: 'Administrador',
  role: Role.Admin,
};

export const RECEPTIONIST: AuthUser = {
  id: 2,
  email: 'recepcion@hotelbahia.com',
  name: 'Recepción',
  role: Role.Receptionist,
};
