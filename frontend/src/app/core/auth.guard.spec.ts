import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { ADMIN, RECEPTIONIST } from '../../testing/auth';
import { roleGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { AuthUser, Role } from './models';

describe('roleGuard', () => {
  let current: AuthUser | null;
  const auth = {
    isLoggedIn: () => current !== null,
    user: () => current,
    hasRole: (...roles: Role[]) => !!current && roles.includes(current.role),
  };

  function run(url: string, ...roles: Role[]) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    return TestBed.runInInjectionContext(() =>
      roleGuard(...roles)({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );
  }

  const serialize = (result: unknown) => TestBed.inject(Router).serializeUrl(result as UrlTree);

  it('sin sesión lleva al login con la página pedida', () => {
    current = null;
    const result = run('/admin/disponibilidad', Role.Admin);
    expect(serialize(result)).toBe('/login?returnUrl=%2Fadmin%2Fdisponibilidad');
  });

  it('deja entrar si el rol está permitido', () => {
    current = RECEPTIONIST;
    expect(run('/admin/disponibilidad', Role.Admin, Role.Receptionist)).toBe(true);
  });

  it('con otro rol lleva a la pantalla de ese rol', () => {
    current = RECEPTIONIST;
    expect(serialize(run('/admin/inventario', Role.Admin))).toBe('/admin/disponibilidad');
    current = ADMIN;
    expect(serialize(run('/solo-recepcion', Role.Receptionist))).toBe('/admin/inventario');
  });
});
