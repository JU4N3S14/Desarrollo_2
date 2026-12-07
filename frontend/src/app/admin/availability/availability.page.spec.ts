import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AvailabilityService } from '../../core/availability.service';
import { toIsoMonth } from '../../core/dates';
import { OccupancyCalendar, RoomStatus } from '../../core/models';
import { AvailabilityPage, monthLabel } from './availability.page';

const calendar = (month = '2026-12'): OccupancyCalendar => ({
  month,
  days: ['2026-12-01', '2026-12-02', '2026-12-03'],
  rooms: [
    {
      id: 1,
      number: '101',
      floor: 1,
      status: RoomStatus.Available,
      roomTypeName: 'Sencilla',
      occupiedDays: ['2026-12-02'],
    },
    {
      id: 2,
      number: '102',
      floor: 1,
      status: RoomStatus.Maintenance,
      roomTypeName: 'Sencilla',
      occupiedDays: [],
    },
  ],
  summary: [
    { date: '2026-12-01', occupied: 0, total: 2 },
    { date: '2026-12-02', occupied: 1, total: 2 },
    { date: '2026-12-03', occupied: 0, total: 2 },
  ],
});

const freeResult = {
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  rooms: [
    {
      id: 1,
      number: '101',
      floor: 1,
      status: RoomStatus.Available,
      roomType: { id: 1, name: 'Sencilla', capacity: 1, pricePerNight: 180000 },
    },
  ],
};

describe('monthLabel', () => {
  it('muestra el mes en español', () => {
    expect(monthLabel('2026-12').toLowerCase()).toContain('diciembre');
    expect(monthLabel('2026-12')).toContain('2026');
  });
});

describe('AvailabilityPage', () => {
  const api = { findFree: vi.fn(), calendar: vi.fn() };

  function create() {
    const fixture = TestBed.createComponent(AvailabilityPage);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, page: fixture.componentInstance };
  }

  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
    api.calendar.mockReturnValue(of(calendar()));
    api.findFree.mockReturnValue(of(freeResult));
    TestBed.configureTestingModule({
      imports: [AvailabilityPage],
      providers: [{ provide: AvailabilityService, useValue: api }],
    });
  });

  it('carga el calendario del mes actual al abrir', () => {
    create();
    expect(api.calendar).toHaveBeenCalledWith(toIsoMonth(new Date()));
  });

  it('dibuja una fila por habitación y una columna por día', async () => {
    const { fixture, el } = create();
    await fixture.whenStable();
    expect(el.querySelectorAll('tbody tr').length).toBeGreaterThanOrEqual(2);
    expect(el.querySelectorAll('.calendar thead th.day-col')).toHaveLength(3);
  });

  it('marca las celdas reservadas y las de mantenimiento', async () => {
    const { fixture, el } = create();
    await fixture.whenStable();
    const rows = el.querySelectorAll('.calendar tbody tr');
    expect(rows[0].querySelectorAll('td.busy')).toHaveLength(1);
    expect(rows[1].querySelectorAll('td.off')).toHaveLength(3);
  });

  it('cambia de mes con las flechas y vuelve a hoy', () => {
    const { page } = create();
    api.calendar.mockClear();
    (page as unknown as { shift(d: number): void }).shift(1);
    const next = api.calendar.mock.calls[0][0] as string;
    expect(next > toIsoMonth(new Date())).toBe(true);
    (page as unknown as { goToToday(): void }).goToToday();
    expect(api.calendar).toHaveBeenLastCalledWith(toIsoMonth(new Date()));
  });

  it('muestra el error si el calendario no carga', async () => {
    api.calendar.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500, error: { message: 'Falló' } })),
    );
    const { fixture, el } = create();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('.alert.error')?.textContent).toContain('Falló');
  });

  it('consulta las habitaciones libres con las fechas y huéspedes', async () => {
    const { fixture, el, page } = create();
    page['form'].setValue({ checkIn: '2026-12-20', checkOut: '2026-12-22', guests: 2 });
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(api.findFree).toHaveBeenCalledWith({
      checkIn: '2026-12-20',
      checkOut: '2026-12-22',
      guests: 2,
    });
    expect(el.querySelector('.summary')?.textContent).toContain('1 habitación libre');
    expect(el.textContent).toContain('101');
  });

  it('no consulta si faltan fechas', async () => {
    const { fixture, el } = create();
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(api.findFree).not.toHaveBeenCalled();
    expect(el.querySelector('.alert.error')?.textContent).toContain('fecha de llegada');
  });

  it('muestra el mensaje de la API si la consulta falla', async () => {
    api.findFree.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { message: 'La fecha de llegada no puede estar en el pasado' },
          }),
      ),
    );
    const { fixture, el, page } = create();
    page['form'].setValue({ checkIn: '2020-01-01', checkOut: '2020-01-02', guests: null });
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('en el pasado');
    expect(el.querySelector('.summary')).toBeNull();
  });
});
