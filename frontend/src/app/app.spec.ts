import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ADMIN, RECEPTIONIST } from '../testing/auth';
import { App } from './app';
import { AuthService } from './core/auth.service';
import { AuthUser } from './core/models';
import { signal } from '@angular/core';

describe('App', () => {
  const user = signal<AuthUser | null>(null);
  const auth = { user, logout: vi.fn(() => user.set(null)) };

  async function render(current: AuthUser | null) {
    user.set(current);
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const links = () => [...el.querySelectorAll('nav a')].map((a) => a.textContent?.trim());
    return { fixture, el, links };
  }

  it('muestra la marca y la navegación pública', async () => {
    const { el, links } = await render(null);
    expect(el.querySelector('.brand')?.textContent).toContain('Hotel Bahía');
    expect(links()).toEqual(['Habitaciones', 'Reservar', 'Ingresar']);
  });

  it('el personal ve disponibilidad, su nombre y su rol', async () => {
    const { el, links } = await render(RECEPTIONIST);
    expect(links()).toEqual(['Disponibilidad', 'Habitaciones', 'Reservar']);
    expect(el.querySelector('.session')?.textContent).toContain('Recepción');
    expect(el.querySelector('.session')?.textContent).toContain('Recepcionista');
  });

  it('solo el administrador ve el panel y el inventario', async () => {
    const { links } = await render(ADMIN);
    expect(links()).toEqual(['Panel', 'Disponibilidad', 'Habitaciones', 'Inventario', 'Reservar']);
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
});
