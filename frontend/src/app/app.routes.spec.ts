import { routes } from './app.routes';

describe('rutas', () => {
  const guarded = (path: string) => routes.find((r) => r.path === path)?.canActivate?.length ?? 0;

  it('las pantallas internas tienen guard de rol', () => {
    expect(guarded('admin/panel')).toBe(1);
    expect(guarded('admin/inventario')).toBe(1);
    expect(guarded('admin/disponibilidad')).toBe(1);
  });

  it('las pantallas públicas no piden sesión', () => {
    expect(guarded('')).toBe(0);
    expect(guarded('reservar')).toBe(0);
    expect(guarded('login')).toBe(0);
  });
});
