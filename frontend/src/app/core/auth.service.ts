import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { map, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthUser, LoginResponse, Role } from './models';

export const SESSION_KEY = 'hb.session';

interface Session {
  accessToken: string;
  user: AuthUser;
}

/** Pantalla a la que va cada rol al iniciar sesión. */
export function homeFor(role: Role): string {
  return role === Role.Admin ? '/admin/inventario' : '/admin/disponibilidad';
}

/** Lee el vencimiento (exp) del token; si no se puede leer, se toma como vencido. */
export function tokenExpired(token: string, now = Date.now()): boolean {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(part)) as { exp?: unknown };
    return typeof exp !== 'number' || exp * 1000 <= now;
  } catch {
    return true;
  }
}

/** Solo acepta rutas internas para no redirigir a otro sitio después del login. */
export function safeReturnUrl(url: string | null | undefined): string | null {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : null;
}

function readSession(): Session | null {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as Session | null;
    if (session?.accessToken && session.user && !tokenExpired(session.accessToken)) {
      return session;
    }
  } catch {
    // Si el valor guardado está dañado se descarta.
  }
  localStorage.removeItem(SESSION_KEY);
  return null;
}

/** Inicio y cierre de sesión del personal; la sesión se guarda en el navegador. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly session = signal<Session | null>(readSession());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.accessToken ?? null);

  login(email: string, password: string): Observable<AuthUser> {
    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, { email, password })
      .pipe(
        tap((res) => {
          const session = { accessToken: res.accessToken, user: res.user };
          localStorage.setItem(SESSION_KEY, JSON.stringify(session));
          this.session.set(session);
        }),
        map((res) => res.user),
      );
  }

  logout(): void {
    localStorage.removeItem(SESSION_KEY);
    this.session.set(null);
  }

  /** Indica si hay una sesión vigente; si el token ya venció, la cierra. */
  isLoggedIn(): boolean {
    const token = this.token();
    if (token && tokenExpired(token)) this.logout();
    return this.session() !== null;
  }

  /** Sin roles, basta con haber iniciado sesión. */
  hasRole(...roles: Role[]): boolean {
    const user = this.isLoggedIn() ? this.user() : null;
    return !!user && (roles.length === 0 || roles.includes(user.role));
  }
}
