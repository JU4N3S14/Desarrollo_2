import type { Request } from 'express';
import { Role } from './role.enum';

/** Datos que viajan dentro del token. */
export interface TokenPayload {
  sub: number;
  email: string;
  name: string;
  role: Role;
}

/** Usuario que se devuelve al cliente, sin la contraseña. */
export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

/** Petición a la que el guard ya le agregó el usuario autenticado. */
export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}
