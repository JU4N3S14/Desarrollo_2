import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { DashboardService } from '../../core/dashboard.service';
import { DashboardSummary, ReservationStatus } from '../../core/models';
import { barHeight, dayLabel, DashboardPage, percentChange } from './dashboard.page';

const summary = (over: Partial<DashboardSummary['revenue']> = {}): DashboardSummary => ({
  date: '2026-12-11',
  month: '2026-12',
  rooms: { total: 15, byStatus: { available: 12, occupied: 2, cleaning: 0, maintenance: 1 } },
  occupancy: {
    occupied: 3,
    total: 15,
    rate: 20,
    days: [
      { date: '2026-12-11', occupied: 3, total: 15 },
      { date: '2026-12-12', occupied: 0, total: 15 },
      { date: '2026-12-13', occupied: 15, total: 15 },
    ],
  },
  reservations: {
    arrivalsToday: 2,
    departuresToday: 1,
    active: 7,
    createdThisMonth: 9,
    cancelledThisMonth: 1,
  },
  revenue: { month: 1500000, previousMonth: 1000000, cancellationFees: 180000, ...over },
  recent: [
    {
      id: 1,
      code: 'HB-7K3M9QXA',
      guestName: 'Ana Pérez',
      roomNumber: '201',
      checkIn: '2026-12-20',
      checkOut: '2026-12-22',
      status: ReservationStatus.Confirmed,
      total: 520000,
    },
  ],
});

describe('funciones del panel', () => {
  it('dayLabel muestra el día corto', () => {
    expect(dayLabel('2026-12-11')).toMatch(/^vie\S* 11$/);
  });

  it('percentChange compara con el mes anterior', () => {
    expect(percentChange(1500, 1000)).toBe(50);
    expect(percentChange(500, 1000)).toBe(-50);
    expect(percentChange(500, 0)).toBeNull();
  });

  it('barHeight escala contra la capacidad', () => {
    expect(barHeight({ date: 'x', occupied: 3, total: 15 })).toBe(20);
    expect(barHeight({ date: 'x', occupied: 0, total: 0 })).toBe(0);
  });
});

describe('DashboardPage', () => {
  const api = { summary: vi.fn() };

  async function render() {
    TestBed.configureTestingModule({
      imports: [DashboardPage],
      providers: [{ provide: DashboardService, useValue: api }],
    });
    const fixture = TestBed.createComponent(DashboardPage);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => api.summary.mockReset().mockReturnValue(of(summary())));

  it('muestra la ocupación, las reservas y los ingresos', async () => {
    const { el } = await render();
    const text = el.textContent ?? '';
    expect(el.querySelector('.hero-value')?.textContent).toContain('20 %');
    expect(text).toContain('3 de 15 habitaciones');
    expect(text).toContain('Llegadas hoy');
    expect(text).toMatch(/1[.,]500[.,]000/);
    expect(text).toContain('+50 % frente al mes anterior');
    expect(text).toContain('HB-7K3M9QXA');
    expect(text).toContain('Confirmada');
    expect(text).toContain('En mantenimiento');
  });

  it('dibuja una columna por día con nada en los días vacíos', async () => {
    const { el } = await render();
    const slots = el.querySelectorAll('.slot');
    expect(slots).toHaveLength(3);
    expect(slots[0].getAttribute('aria-label')).toContain('3 de 15 habitaciones (20 %)');
    expect(slots[1].querySelector('.bar')).toBeNull();
    expect(slots[2].querySelector<HTMLElement>('.bar')?.style.height).toBe('100%');
    expect(el.querySelectorAll('details tbody tr')).toHaveLength(3);
  });

  it('indica cuando los ingresos bajan o no hay mes anterior', async () => {
    api.summary.mockReturnValue(of(summary({ month: 500000 })));
    let { el } = await render();
    expect(el.querySelector('.delta.down')?.textContent).toContain('-50 %');

    TestBed.resetTestingModule();
    api.summary.mockReturnValue(of(summary({ previousMonth: 0 })));
    ({ el } = await render());
    expect(el.textContent).toContain('Sin ingresos el mes anterior');

    TestBed.resetTestingModule();
    api.summary.mockReturnValue(of(summary({ month: 1000000 })));
    ({ el } = await render());
    expect(el.textContent).toContain('Igual que el mes anterior');
  });

  it('avisa si todavía no hay reservas', async () => {
    api.summary.mockReturnValue(of({ ...summary(), recent: [] }));
    const { el } = await render();
    expect(el.textContent).toContain('Todavía no hay reservas.');
  });

  it('muestra el error y permite reintentar', async () => {
    api.summary.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const { el, fixture } = await render();
    expect(el.querySelector('.alert.error')?.textContent).toContain('No se pudo conectar');

    api.summary.mockReturnValue(of(summary()));
    el.querySelector<HTMLButtonElement>('.page-head button')!.click();
    await fixture.whenStable();
    expect(el.querySelector('.alert.error')).toBeNull();
    expect(el.querySelector('.hero-value')).not.toBeNull();
  });
});
