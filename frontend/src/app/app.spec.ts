import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ADMIN, RECEPTIONIST } from '../testing/auth';
import { Observable, of, throwError } from 'rxjs';
import { App, REPOSITORY_URL } from './app';
import { AuthService } from './core/auth.service';
import { AuthUser, VersionInfo } from './core/models';
import { StatusService } from './core/status.service';
import { signal } from '@angular/core';

describe('App', () => {
  const user = signal<AuthUser | null>(null);
  const auth = { user, logout: vi.fn(() => user.set(null)) };

  const status = { version: vi.fn<() => Observable<VersionInfo>>() };
  const info = (commit: string): VersionInfo => ({
    version: '1.2.0',
    commit,
    environment: 'production',
    startedAt: '2026-12-11T15:00:00.000Z',
  });

  async function render(current: AuthUser | null) {
    user.set(current);
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: StatusService, useValue: status },
      ],
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const links = () => [...el.querySelectorAll('nav a')].map((a) => a.textContent?.trim());
    return { fixture, el, links };
  }

  beforeEach(() => status.version.mockReset().mockReturnValue(of(info('abc1234'))));

  it('muestra la marca y la navegación pública', async () => {
    const { el, links } = await render(null);
    expect(el.querySelector('.brand')?.textContent).toContain('Hotel Bahía');
    expect(links()).toEqual(['Habitaciones', 'Reservar', 'Ingresar']);
  });

  it('el personal ve disponibilidad, su nombre y su rol', async () => {
    const { el, links } = await render(RECEPTIONIST);
    expect(links()).toEqual(['Recepción','Disponibilidad', 'Dotación', 'Habitaciones', 'Reservar']);
    expect(el.querySelector('.session')?.textContent).toContain('Recepción');
    expect(el.querySelector('.session')?.textContent).toContain('Recepcionista');
  });

  it('solo el administrador ve el panel y el inventario', async () => {
    const { links } = await render(ADMIN);
    expect(links()).toEqual([
      'Panel',
      'Recepción',
      'Disponibilidad',
      'Dotación',
      'Habitaciones',
      'Inventario',
      'Reservar',
    ]);
  });

  it('Salir cierra la sesión y vuelve a la portada', async () => {
    const { el, fixture, links } = await render(ADMIN);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    el.querySelector<HTMLButtonElement>('nav button')!.click();
    await fixture.whenStable();
    expect(auth.logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/');
    expect(links()).toContain('Ingresar');
  });

  it('muestra en el pie la versión y el commit publicados', async () => {
    const { el } = await render(null);
    const version = el.querySelector('.footer .version');
    expect(version?.textContent).toContain('Versión 1.2.0');
    const link = version?.querySelector('a');
    expect(link?.textContent).toContain('commit abc1234');
    expect(link?.getAttribute('href')).toBe(`${REPOSITORY_URL}/commit/abc1234`);
  });

  it('no enlaza un commit desconocido', async () => {
    status.version.mockReturnValue(of(info('desconocido')));
    const { el } = await render(null);
    const version = el.querySelector('.footer .version');
    expect(version?.textContent).toContain('commit desconocido');
    expect(version?.querySelector('a')).toBeNull();
  });

  it('si la API no responde, el pie no muestra la versión', async () => {
    status.version.mockReturnValue(throwError(() => new Error('sin conexión')));
    const { el } = await render(null);
    expect(el.querySelector('.footer .version')).toBeNull();
    expect(el.querySelector('.footer')?.textContent).toContain('Proyecto académico');
  });
});
