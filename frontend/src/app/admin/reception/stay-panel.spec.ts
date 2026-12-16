import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AvailabilityService } from '../../core/availability.service';
import { addDays, toIsoDate } from '../../core/dates';
import { Bill, Notice, RoomStatus, StaffReservation, SupplyCategory } from '../../core/models';
import { ReservationsService } from '../../core/reservations.service';
import { StockService } from '../../core/stock.service';
import { staffReservation } from '../../../testing/reservations';
import { StayPanel } from './stay-panel';

describe('StayPanel', () => {
  const api = { getBill: vi.fn(), getBillPdf: vi.fn(), changeRoom: vi.fn(), checkOut: vi.fn() };
  const stockApi = { listRoomStock: vi.fn(), addConsumption: vi.fn() };
  const availability = { findFree: vi.fn() };
  const today = toIsoDate(new Date());
  const tomorrow = addDays(today, 1);

  const bill: Bill = {
    reservationId: 2,
    code: 'HB-TEST1234',
    guestName: 'Laura Gómez',
    guestEmail: 'laura@example.com',
    checkIn: today,
    checkOut: tomorrow,
    nights: 1,
    roomNumber: '305',
    isFinal: false,
    lodging: { roomNumber: '201', amount: 312000 },
    roomChanges: [
      { date: today, fromRoom: '201', toRoom: '305', reason: 'Aire dañado', amount: 228000 },
    ],
    consumptions: [{ name: 'Agua 500 ml', quantity: 2, unitPrice: 4000, amount: 8000 }],
    lodgingTotal: 540000,
    consumptionsTotal: 8000,
    total: 548000,
  };

  const stock = (itemId: number, name: string, category: SupplyCategory, quantity: number) => ({
    id: itemId,
    itemId,
    quantity,
    item: { id: itemId, name, category },
  });
  const freeRoom = (id: number, number: string, status: RoomStatus) => ({
    id,
    number,
    status,
    roomType: { name: 'Suite' },
  });

  beforeEach(() => {
    api.getBill.mockReset().mockReturnValue(of(bill));
    api.changeRoom.mockReset().mockReturnValue(of({}));
    api.checkOut.mockReset().mockReturnValue(of({}));
    stockApi.addConsumption.mockReset().mockReturnValue(of({}));
    stockApi.listRoomStock
      .mockReset()
      .mockReturnValue(
        of([
          stock(1, 'Agua 500 ml', SupplyCategory.Minibar, 6),
          stock(2, 'Gaseosa 350 ml', SupplyCategory.Minibar, 0),
          stock(6, 'Toalla de baño', SupplyCategory.Linen, 4),
        ]),
      );
    availability.findFree.mockReset().mockReturnValue(
      of({
        rooms: [
          freeRoom(14, '304', RoomStatus.Cleaning),
          freeRoom(15, '305', RoomStatus.Available),
        ],
      }),
    );
    TestBed.configureTestingModule({
      imports: [StayPanel],
      providers: [
        { provide: ReservationsService, useValue: api },
        { provide: StockService, useValue: stockApi },
        { provide: AvailabilityService, useValue: availability },
      ],
    });
  });

  afterEach(() => vi.restoreAllMocks());

  async function render(overrides: Partial<StaffReservation> = {}) {
    const fixture = TestBed.createComponent(StayPanel);
    const reservation = staffReservation({ checkIn: today, checkOut: tomorrow, ...overrides });
    fixture.componentRef.setInput('reservation', reservation);
    const notices: Notice[] = [];
    fixture.componentInstance.done.subscribe((notice) => notices.push(notice));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const options = (form: string) =>
      [...el.querySelectorAll(`.${form} option`)].slice(1).map((o) => o.textContent?.trim());
    // Elige una opción por posición (0 es "Selecciona…").
    const pick = (form: string, index: number) => {
      const select = el.querySelector<HTMLSelectElement>(`.${form} select`)!;
      select.selectedIndex = index;
      select.dispatchEvent(new Event('change'));
    };
    const fill = (form: string, value: string) => {
      const field = el.querySelector<HTMLInputElement>(`.${form} input`)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
    };
    const submit = async (form: string) => {
      el.querySelector(`.${form}`)!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };
    const checkOut = async () => {
      el.querySelector<HTMLButtonElement>('.actions .primary')!.click();
      await fixture.whenStable();
    };
    return { fixture, el, notices, options, pick, fill, submit, checkOut };
  }

  it('muestra la cuenta con cambios, consumos y total', async () => {
    const { el } = await render();
    const rows = [...el.querySelectorAll('.bill tr')].map((r) => r.textContent);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain('1 noche)');
    expect(rows[1]).toContain('Cambio de la 201 a la 305');
    expect(rows[2]).toContain('2 × Agua 500 ml');
    expect(rows[3]).toMatch(/548[.,]000/);
  });

  it('solo ofrece minibar con existencias y habitaciones disponibles', async () => {
    const { options } = await render();
    expect(options('consumption')).toEqual(['Agua 500 ml (quedan 6)']);
    expect(options('room-change')).toEqual(['305 · Suite']);
    expect(availability.findFree).toHaveBeenCalledWith({
      checkIn: today,
      checkOut: tomorrow,
      guests: 1,
    });
  });

  it('carga un consumo a la reserva', async () => {
    const { notices, pick, fill, submit } = await render();
    pick('consumption', 1);
    fill('consumption', '3');
    await submit('consumption');
    expect(stockApi.addConsumption).toHaveBeenCalledWith(2, 1, 3);
    expect(notices).toEqual([{ kind: 'ok', text: 'Consumo cargado a la cuenta.' }]);
  });

  it('cambia de habitación con el motivo sin espacios sobrantes', async () => {
    const { pick, fill, submit } = await render();
    pick('room-change', 1);
    fill('room-change', '  Aire dañado ');
    await submit('room-change');
    expect(api.changeRoom).toHaveBeenCalledWith(2, 15, 'Aire dañado');
  });

  it('no envía formularios incompletos', async () => {
    const { el, submit } = await render();
    await submit('consumption');
    await submit('room-change');
    expect(stockApi.addConsumption).not.toHaveBeenCalled();
    expect(api.changeRoom).not.toHaveBeenCalled();
    expect(el.querySelectorAll('.field-error')).toHaveLength(2);
  });

  it('el día de salida no ofrece cambiar de habitación', async () => {
    const { el } = await render({ checkOut: today });
    expect(el.querySelector('.room-change')).toBeNull();
    expect(availability.findFree).not.toHaveBeenCalled();
  });

  it('pide confirmación antes del check-out', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { notices, checkOut } = await render();
    await checkOut();
    expect(api.checkOut).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    await checkOut();
    expect(api.checkOut).toHaveBeenCalledWith(2);
    expect(notices[0].text).toContain('Check-out de Laura Gómez');
  });

  it('avisa el error de la API y deja volver a intentar', async () => {
    stockApi.addConsumption.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { message: 'Existencias insuficientes: quedan 6' },
          }),
      ),
    );
    const { el, notices, pick, submit } = await render();
    pick('consumption', 1);
    await submit('consumption');
    expect(notices).toEqual([{ kind: 'error', text: 'Existencias insuficientes: quedan 6' }]);
    expect(el.querySelector<HTMLButtonElement>('.consumption button')!.disabled).toBe(false);
  });

  it('recarga la cuenta cuando cambia la reserva', async () => {
    const { fixture } = await render();
    fixture.componentRef.setInput('reservation', staffReservation({ id: 9, checkOut: tomorrow }));
    await fixture.whenStable();
    expect(api.getBill).toHaveBeenLastCalledWith(9);
  });
});
