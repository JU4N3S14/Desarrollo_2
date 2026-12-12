import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { App, REPOSITORY_URL } from './app';
import { VersionInfo } from './core/models';
import { StatusService } from './core/status.service';

describe('App', () => {
  const status = { version: vi.fn<() => Observable<VersionInfo>>() };
  const info = (commit: string): VersionInfo => ({
    version: '1.2.0',
    commit,
    environment: 'production',
    startedAt: '2026-12-11T15:00:00.000Z',
  });

  async function render() {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), { provide: StatusService, useValue: status }],
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => status.version.mockReset().mockReturnValue(of(info('abc1234'))));

  it('muestra la marca y la navegación', async () => {
    const el = await render();
    expect(el.querySelector('.brand')?.textContent).toContain('Hotel Bahía');
    const links = [...el.querySelectorAll('nav a')].map((a) => a.textContent?.trim());
    expect(links).toEqual(['Disponibilidad', 'Habitaciones', 'Inventario', 'Reservar']);
  });

  it('muestra en el pie la versión y el commit publicados', async () => {
    const el = await render();
    const version = el.querySelector('.footer .version');
    expect(version?.textContent).toContain('Versión 1.2.0');
    const link = version?.querySelector('a');
    expect(link?.textContent).toContain('commit abc1234');
    expect(link?.getAttribute('href')).toBe(`${REPOSITORY_URL}/commit/abc1234`);
  });

  it('no enlaza un commit desconocido', async () => {
    status.version.mockReturnValue(of(info('desconocido')));
    const el = await render();
    const version = el.querySelector('.footer .version');
    expect(version?.textContent).toContain('commit desconocido');
    expect(version?.querySelector('a')).toBeNull();
  });

  it('si la API no responde, el pie no muestra la versión', async () => {
    status.version.mockReturnValue(throwError(() => new Error('sin conexión')));
    const el = await render();
    expect(el.querySelector('.footer .version')).toBeNull();
    expect(el.querySelector('.footer')?.textContent).toContain('Proyecto académico');
  });
});
