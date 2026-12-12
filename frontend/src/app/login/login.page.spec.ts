import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ADMIN, RECEPTIONIST } from '../../testing/auth';
import { AuthService } from '../core/auth.service';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  const auth = { login: vi.fn() };

  async function render(url = '/login') {
    auth.login.mockReset();
    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideRouter([{ path: 'login', component: LoginPage }]),
        { provide: AuthService, useValue: auth },
      ],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const fill = (name: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(`[formcontrolname="${name}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = async () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };
    return { el, fill, submit, navigate };
  }

  afterEach(() => vi.restoreAllMocks());

  it('valida los campos antes de enviar', async () => {
    const { el, submit } = await render();
    await submit();
    expect(auth.login).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Escribe un correo válido.');
    expect(el.textContent).toContain('Escribe tu contraseña.');
  });

  it('el administrador entra al inventario', async () => {
    const { fill, submit, navigate } = await render();
    auth.login.mockReturnValue(of(ADMIN));
    fill('email', ' admin@hotelbahia.com ');
    fill('password', 'Admin123*');
    await submit();
    expect(auth.login).toHaveBeenCalledWith('admin@hotelbahia.com', 'Admin123*');
    expect(navigate).toHaveBeenCalledWith('/admin/inventario');
  });

  it('vuelve a la página que se había pedido', async () => {
    const { fill, submit, navigate } = await render(
      '/login?returnUrl=%2Fadmin%2Fdisponibilidad%3Fmes%3D1',
    );
    auth.login.mockReturnValue(of(RECEPTIONIST));
    fill('email', 'recepcion@hotelbahia.com');
    fill('password', 'Recepcion123*');
    await submit();
    expect(navigate).toHaveBeenCalledWith('/admin/disponibilidad?mes=1');
  });

  it('ignora un returnUrl hacia otro sitio', async () => {
    const { fill, submit, navigate } = await render('/login?returnUrl=%2F%2Fotro-sitio.com');
    auth.login.mockReturnValue(of(RECEPTIONIST));
    fill('email', 'recepcion@hotelbahia.com');
    fill('password', 'x');
    await submit();
    expect(navigate).toHaveBeenCalledWith('/admin/disponibilidad');
  });

  it('muestra un mensaje si las credenciales son incorrectas', async () => {
    const { el, fill, submit, navigate } = await render();
    auth.login.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    fill('email', 'admin@hotelbahia.com');
    fill('password', 'mala');
    await submit();
    expect(el.querySelector('.alert.error')?.textContent).toContain(
      'Correo o contraseña incorrectos.',
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it('muestra el error de conexión', async () => {
    const { el, fill, submit } = await render();
    auth.login.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    fill('email', 'admin@hotelbahia.com');
    fill('password', 'x');
    await submit();
    expect(el.querySelector('.alert.error')?.textContent).toContain('No se pudo conectar');
  });

  it('avisa cuando la sesión terminó', async () => {
    const { el } = await render('/login?expired=1');
    expect(el.textContent).toContain('Tu sesión terminó');
  });
});
