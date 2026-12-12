import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, homeFor } from './auth.service';
import { Role } from './models';

/**
 * Deja entrar solo a los usuarios con alguno de los roles indicados.
 * Sin sesión lleva al login y, después de entrar, regresa a la página pedida.
 * Con sesión pero sin permiso, lleva a la pantalla que le corresponde a su rol.
 */
export function roleGuard(...roles: Role[]): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.isLoggedIn()) {
      return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    }
    if (auth.hasRole(...roles)) return true;
    return router.parseUrl(homeFor(auth.user()!.role));
  };
}
