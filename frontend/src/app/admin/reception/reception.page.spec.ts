import { HttpErrorResponse } from '@angular/common/http';
import { Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { addDays, toIsoDate } from '../../core/dates';
import { Notice, ReservationStatus, StaffReservation } from '../../core/models';
import { ReservationsService } from '../../core/reservations.service';
import { staffReservation } from '../../../testing/reservations';
import { ReceptionPage } from './reception.page';
import { StayPanel } from './stay-panel';

/** Reemplaza al panel real, que tiene sus propias pruebas. */
@Component({ selector: 'app-stay-panel', template: '{{ reservation().guestName }}' })
class FakeStayPanel {
  readonly reservation = input.required<StaffReservation>();
  readonly done = output<Notice>();
  readonly closed = output<void>();
}

describe('ReceptionPage', () => {
  const api = { listByStatus: vi.fn(), checkIn: vi.fn(), getBillPdf: vi.fn() };
  const today = toIsoDate(new Date());
  const day = (offset: number) => addDays(today, offset);

  const lists: Partial<Record<ReservationStatus, StaffReservation[]>> = {
    [ReservationStatus.Confirmed]: [
      staffReservation({ id: 1, guestName: 'Llega hoy', checkIn: today, checkOut: day(2) }),
      staffReservation({ id: 2, guestName: 'Atrasado', checkIn: day(-1), checkOut: day(1) }),
      staffReservation({ id: 3, guestName: 'Futuro', checkIn: day(1), checkOut: day(3) }),
      staffReservation({ id: 4, guestName: 'No llegó', checkIn: day(-3), checkOut: today }),
    ],
    [ReservationStatus.InProgress]: [
      staffReservation({ id: 5, guestName: 'Se queda', checkOut: day(2) }),
      staffReservation({ id: 6, guestName: 'Se va', checkOut: today }),
    ],
    [ReservationStatus.Completed]: [
      staffReservation({ id: 7, guestName: 'Salió hoy', checkedOutAt: new Date().toISOString() }),
      staffReservation({ id: 8, guestName: 'Salió antes', checkedOutAt: '2020-01-01T15:00:00Z' }),
    ],
  };

  beforeEach(() => {
    api.listByStatus
      .mockReset()
      .mockImplementation((status: ReservationStatus) => of(lists[status]));
    api.checkIn.mockReset().mockReturnValue(of({}));
    api.getBillPdf.mockReset();
    TestBed.configureTestingModule({
      imports: [ReceptionPage],
      providers: [{ provide: ReservationsService, useValue: api }],
    });
    TestBed.overrideComponent(ReceptionPage, {
      remove: { imports: [StayPanel] },
      add: { imports: [FakeStayPanel] },
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(ReceptionPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const names = (section: string) =>
      [...el.querySelectorAll(`.${section} tbody tr`)].map((row) =>
        row.querySelector('td')?.textContent?.trim(),
      );
    const clickFirst = async (section: string) => {
      el.querySelector<HTMLButtonElement>(`.${section} tbody button`)!.click();
      await fixture.whenStable();
    };
    return { fixture, el, names, clickFirst };
  }

  it('muestra solo las llegadas vigentes y marca las atrasadas', async () => {
    const { el, names } = await render();
    expect(names('arrivals')).toEqual(['Llega hoy', 'Atrasado']);
    expect(el.querySelectorAll('.arrivals .late')).toHaveLength(1);
  });

  it('ordena a los huéspedes por salida y avisa quién sale hoy', async () => {
    const { el, names } = await render();
    expect(names('guests')).toEqual(['Se va', 'Se queda']);
    expect(el.querySelector('.guests tbody tr')?.textContent).toContain('Sale hoy');
  });

  it('en las salidas solo aparecen las de hoy', async () => {
    const { names } = await render();
    expect(names('departures')).toEqual(['Salió hoy']);
  });

  it('hace el check-in, avisa y recarga las listas', async () => {
    const { el, clickFirst } = await render();
    await clickFirst('arrivals');
    expect(api.checkIn).toHaveBeenCalledWith(1);
    expect(el.querySelector('.alert.ok')?.textContent).toContain('Check-in de Llega hoy');
    expect(api.listByStatus).toHaveBeenCalledTimes(6);
  });

  it('muestra el error del check-in sin recargar', async () => {
    api.checkIn.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { message: 'La habitación 201 no está lista' },
          }),
      ),
    );
    const { el, clickFirst } = await render();
    await clickFirst('arrivals');
    expect(el.querySelector('.alert.error')?.textContent).toContain('no está lista');
    expect(api.listByStatus).toHaveBeenCalledTimes(3);
  });

  it('abre el panel del huésped elegido', async () => {
    const { el, clickFirst } = await render();
    expect(el.querySelector('app-stay-panel')).toBeNull();
    await clickFirst('guests');
    expect(el.querySelector('app-stay-panel')?.textContent).toContain('Se va');
  });

  it('avisa si no se pueden cargar las reservas', async () => {
    api.listByStatus.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const { el } = await render();
    expect(el.querySelector('.alert.error')?.textContent).toContain('No se pudo conectar');
  });
});
