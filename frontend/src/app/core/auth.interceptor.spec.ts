import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../environments/environment';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let token: string | null;
  const auth = { token: () => token, logout: vi.fn() };
  const api = environment.apiUrl;

  beforeEach(() => {
    auth.logout.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
    vi.restoreAllMocks();
  });

  it('agrega el token a las peticiones de la API', () => {
    token = 'abc';
    http.get(`${api}/rooms`).subscribe();
    const req = backend.expectOne(`${api}/rooms`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
    req.flush([]);
  });

  it('no agrega nada sin sesión', () => {
    token = null;
    http.get(`${api}/rooms`).subscribe();
    expect(backend.expectOne(`${api}/rooms`).request.headers.has('Authorization')).toBe(false);
  });

  it('no envía el token a otros sitios', () => {
    token = 'abc';
    http.get('https://otro-sitio.com/datos').subscribe();
    const req = backend.expectOne('https://otro-sitio.com/datos');
    expect(req.request.headers.has('Authorization')).toBe(false);
  });

  it('con 401 cierra la sesión y lleva al login', () => {
    token = 'vencido';
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    let failed = false;
    http.get(`${api}/rooms`).subscribe({ error: () => (failed = true) });
    backend.expectOne(`${api}/rooms`).flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(failed).toBe(true);
    expect(auth.logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/', expired: 1 },
    });
  });

  it('otros errores pasan sin cerrar la sesión', () => {
    token = 'abc';
    http.get(`${api}/rooms`).subscribe({ error: () => undefined });
    backend.expectOne(`${api}/rooms`).flush(null, { status: 403, statusText: 'Forbidden' });
    expect(auth.logout).not.toHaveBeenCalled();
  });
});
