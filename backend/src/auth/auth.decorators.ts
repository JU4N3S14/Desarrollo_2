import {
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, ROLES_KEY } from './auth.guard';
import { AuthenticatedRequest, AuthUser } from './auth.types';
import { Role } from './role.enum';

/**
 * Protege una ruta o un controlador. Sin roles basta con haber iniciado sesión;
 * con roles, solo pasan los usuarios que tengan alguno de ellos.
 *
 * Ejemplo: @Auth(Role.ADMIN)
 */
export function Auth(...roles: Role[]) {
  return applyDecorators(SetMetadata(ROLES_KEY, roles), UseGuards(AuthGuard));
}

/** Inyecta el usuario autenticado en el parámetro del controlador. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
