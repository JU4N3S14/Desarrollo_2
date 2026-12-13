import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { ADMIN, fakeToken, RECEPTIONIST } from '../../testing/auth';
import { AuthService, homeFor, safeReturnUrl, SESSION_KEY, tokenExpired } from './auth.service';
import { AuthUser, Role } from './models';

describe('funciones de sesión', () => {
  it('homeFor lleva a cada rol a su pantalla', () => {
    expect(homeFor(Role.Admin)).toBe('/admin/inventario');
    expect(homeFor(Role.Receptionist)).toBe('/admin/disponibilidad');
  });

  it('tokenExpired lee el vencimiento del token', () => {
    expect(tokenExpired(fakeToken(60))).toBe(false);
    expect(tokenExpired(fakeToken(-60))).toBe(true);
    expect(tokenExpired('no-es-un-token')).toBe(true);
    expect(tokenExpired(`a.${btoa('{}')}.b`)).toBe(true);
  });

  it('safeReturnUrl solo acepta rutas internas', () => {
    expect(safeReturnUrl('/admin/disponibilidad')).toBe('/admin/disponibilidad');
    expect(safeReturnUrl('//otro-sitio.com')).toBeNull();
    expect(safeReturnUrl('https://otro-sitio.com')).toBeNull();
    expect(safeReturnUrl(null)).toBeNull();
  });
});

describe('AuthService', () => {
  let http: HttpTestingController;

  function setup(): AuthService {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  const save = (accessToken: string, user: AuthUser) =>
    localStorage.setItem(SESSION_KEY, JSON.stringify({ accessToken, user }));

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('inicia sesión, guarda la sesión y conoce el rol', () => {
    const auth = setup();
    const token = fakeToken();
    let user: AuthUser | undefined;
    auth.login('admin@hotelbahia.com', 'Admin123*').subscribe((u) => (user = u));

    const req = http.expectOne({ method: 'POST', url: `${environment.apiUrl}/auth/login` });
    expect(req.request.body).toEqual({ email: 'admin@hotelbahia.com', password: 'Admin123*' });
    req.flush({ accessToken: token, user: ADMIN });

    expect(user).toEqual(ADMIN);
    expect(auth.token()).toBe(token);
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.hasRole()).toBe(true);
    expect(auth.hasRole(Role.Admin)).toBe(true);
    expect(auth.hasRole(Role.Receptionist)).toBe(false);
    expect(JSON.parse(localStorage.getItem(SESSION_KEY)!)).toEqual({
      accessToken: token,
      user: ADMIN,
    });
  });

  it('recupera la sesión guardada al recargar la página', () => {
    save(fakeToken(), RECEPTIONIST);
    const auth = setup();
    expect(auth.user()).toEqual(RECEPTIONIST);
    expect(auth.hasRole(Role.Receptionist)).toBe(true);
  });

  it('descarta una sesión guardada vencida', () => {
    save(fakeToken(-1), ADMIN);
    expect(setup().user()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('descarta una sesión guardada dañada', () => {
    localStorage.setItem(SESSION_KEY, '{dañado');
    expect(setup().isLoggedIn()).toBe(false);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('cierra la sesión si el token vence mientras se usa la app', () => {
    save(fakeToken(), ADMIN);
    const auth = setup();
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * 3600 * 1000);
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.user()).toBeNull();
  });

  it('logout borra la sesión', () => {
    save(fakeToken(), ADMIN);
    const auth = setup();
    auth.logout();
    expect(auth.user()).toBeNull();
    expect(auth.hasRole()).toBe(false);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });
});
