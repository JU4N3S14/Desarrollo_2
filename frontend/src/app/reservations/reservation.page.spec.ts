import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { convertToParamMap, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, Subject, throwError } from 'rxjs';
import { AvailabilityService } from '../core/availability.service';
import {
  FreeRoom,
  FreeRoomsResult,
  Reservation,
  ReservationStatus,
  RoomStatus,
} from '../core/models';
import { ReservationsService } from '../core/reservations.service';
import { INVALID_SEARCH, parseReservationQuery, ReservationPage } from './reservation.page';

const doble = { id: 2, name: 'Doble', capacity: 2, pricePerNight: 260000 };
const room = (id: number, number: string): FreeRoom => ({
  id,
  number,
  floor: 2,
  status: RoomStatus.Available,
  roomType: doble,
});
const free = (rooms: FreeRoom[]): FreeRoomsResult => ({
  checkIn: '2099-05-10',
  checkOut: '2099-05-13',
  nights: 3,
  rooms,
});

const reservation: Reservation = {
  id: 1,
  code: 'HB-7K3M9QXA',
  roomId: 21,
  checkIn: '2099-05-10',
  checkOut: '2099-05-13',
  guests: 2,
  guestName: 'Ana Pérez',
  guestEmail: 'ana@correo.com',
  status: ReservationStatus.Confirmed,
  total: 780000,
  cancellationFee: 0,
  cancelledAt: null,
  createdAt: '2099-01-01T00:00:00Z',
  updatedAt: '2099-01-01T00:00:00Z',
};

const QUERY = 'roomTypeId=2&checkIn=2099-05-10&checkOut=2099-05-13&guests=2';

describe('parseReservationQuery', () => {
  const parse = (query: Record<string, string>) =>
    parseReservationQuery(convertToParamMap(query), '2099-01-01');
  const valid = { roomTypeId: '2', checkIn: '2099-05-10', checkOut: '2099-05-13', guests: '2' };

  it('convierte los parámetros a números y fechas', () => {
    expect(parse(valid)).toEqual({
      roomTypeId: 2,
      checkIn: '2099-05-10',
      checkOut: '2099-05-13',
      guests: 2,
    });
  });

  it('asume 1 huésped si no se envían huéspedes', () => {
    expect(parse({ ...valid, guests: '' })).toMatchObject({ guests: 1 });
    const { roomTypeId, checkIn, checkOut } = valid;
    expect(parse({ roomTypeId, checkIn, checkOut })).toMatchObject({ guests: 1 });
  });

  it.each([
    { roomTypeId: '' },
    { roomTypeId: 'abc' },
    { roomTypeId: '0' },
    { checkIn: '10/05/2099' },
    { checkOut: '2099-02-30' },
    { guests: '0' },
    { guests: '1.5' },
  ])('rechaza parámetros inválidos: %o', (override) => {
    expect(parse({ ...valid, ...override })).toBe(INVALID_SEARCH);
  });

  it('lee la habitación elegida en el catálogo', () => {
    expect(parse({ ...valid, roomId: '22' })).toMatchObject({ roomId: 22 });
  });

  it.each(['abc', '0', '1.5'])('rechaza una habitación inválida: %s', (roomId) => {
    expect(parse({ ...valid, roomId })).toBe(INVALID_SEARCH);
  });

  it('rechaza una llegada en el pasado', () => {
    expect(parse({ ...valid, checkIn: '2000-01-01' })).toContain('ya pasó');
  });

  it('rechaza una salida igual o anterior a la llegada', () => {
    expect(parse({ ...valid, checkOut: '2099-05-10' })).toContain('posterior');
  });
});

describe('ReservationPage', () => {
  const availability = { findFree: vi.fn() };
  const reservations = { create: vi.fn() };

  beforeEach(() => {
    availability.findFree.mockReset().mockReturnValue(of(free([room(21, '201'), room(22, '202')])));
    reservations.create.mockReset().mockReturnValue(of(reservation));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'reservar', component: ReservationPage }]),
        { provide: AvailabilityService, useValue: availability },
        { provide: ReservationsService, useValue: reservations },
      ],
    });
  });

  async function open(query = QUERY) {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/reservar?${query}`, ReservationPage);
    await harness.fixture.whenStable();
    return { harness, el: harness.routeNativeElement as HTMLElement };
  }

  const type = (el: HTMLElement, name: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(`[formcontrolname="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  async function fillAndSubmit(harness: RouterTestingHarness, el: HTMLElement) {
    type(el, 'guestName', '  Ana Pérez ');
    type(el, 'guestEmail', ' ana@correo.com ');
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await harness.fixture.whenStable();
  }

  it('deja seleccionada la habitación elegida en el catálogo', async () => {
    const { el } = await open(`${QUERY}&roomId=22`);
    const select = el.querySelector<HTMLSelectElement>('[formcontrolname="roomId"]')!;
    expect(select.selectedOptions[0].textContent).toContain('202');
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });

  it('avisa y elige otra si la habitación elegida ya no está libre', async () => {
    const { el } = await open(`${QUERY}&roomId=99`);
    const select = el.querySelector<HTMLSelectElement>('[formcontrolname="roomId"]')!;
    expect(select.selectedOptions[0].textContent).toContain('201');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('ya no está libre');
  });

  it('consulta las habitaciones libres del tipo con las fechas y huéspedes', async () => {
    await open();
    expect(availability.findFree).toHaveBeenCalledWith({
      roomTypeId: 2,
      checkIn: '2099-05-10',
      checkOut: '2099-05-13',
      guests: 2,
    });
  });

  it('muestra el resumen con el tipo, las noches y el total estimado', async () => {
    const { el } = await open();
    const summary = el.querySelector('.summary')!.textContent!;
    expect(summary).toContain('Doble');
    expect(summary).toContain('3 noches · 2 huéspedes');
    expect(summary).toContain('780,000');
    expect(el.querySelector('.note')).toBeNull();
  });

  it('avisa del recargo cuando hay noches de temporada alta', async () => {
    const { el } = await open('roomTypeId=2&checkIn=2099-05-31&checkOut=2099-06-02&guests=2');
    // 31 de mayo a tarifa normal + 1 de junio con 20 % de recargo.
    expect(el.querySelector('.summary')!.textContent).toContain('572,000');
    expect(el.querySelector('.note')?.textContent).toContain('temporada alta');
  });

  it('lista las habitaciones libres y preselecciona la primera', async () => {
    const { el } = await open();
    const select = el.querySelector<HTMLSelectElement>('[formcontrolname="roomId"]')!;
    expect(select.options).toHaveLength(2);
    expect(select.options[select.selectedIndex].textContent).toContain('Habitación 201');
  });

  it('sin huéspedes en la URL reserva para 1 huésped', async () => {
    await open('roomTypeId=2&checkIn=2099-05-10&checkOut=2099-05-13');
    expect(availability.findFree).toHaveBeenCalledWith(expect.objectContaining({ guests: 1 }));
  });

  it('con parámetros inválidos muestra el error y no consulta la API', async () => {
    const { el } = await open('roomTypeId=abc');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(INVALID_SEARCH);
    expect(el.querySelector('form')).toBeNull();
    expect(availability.findFree).not.toHaveBeenCalled();
  });

  it('avisa si ya no quedan habitaciones libres', async () => {
    availability.findFree.mockReturnValue(of(free([])));
    const { el } = await open();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Ya no quedan habitaciones');
    expect(el.querySelector('form')).toBeNull();
    expect(el.textContent).toContain('Buscar otras fechas');
  });

  it('muestra el error de la API si la disponibilidad falla', async () => {
    availability.findFree.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const { el } = await open();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo conectar');
  });

  it('no envía la reserva si faltan datos del huésped', async () => {
    const { harness, el } = await open();
    type(el, 'guestEmail', 'ana@correo');
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await harness.fixture.whenStable();
    expect(reservations.create).not.toHaveBeenCalled();
    expect(el.querySelectorAll('.field-error')).toHaveLength(2);
  });

  it('crea la reserva y muestra el código y el total', async () => {
    const { harness, el } = await open();
    await fillAndSubmit(harness, el);

    expect(reservations.create).toHaveBeenCalledWith({
      roomId: 21,
      checkIn: '2099-05-10',
      checkOut: '2099-05-13',
      guests: 2,
      guestName: 'Ana Pérez',
      guestEmail: 'ana@correo.com',
    });
    const done = el.querySelector('.done')!;
    expect(done.querySelector('.code')?.textContent).toContain('HB-7K3M9QXA');
    expect(done.textContent).toContain('201 · Doble');
    expect(done.textContent).toContain('780,000');
    expect(el.querySelector('h1')?.textContent).toContain('Reserva confirmada');
  });

  it('desactiva el botón mientras se envía y no reserva dos veces', async () => {
    const pending = new Subject<Reservation>();
    reservations.create.mockReturnValue(pending);
    const { harness, el } = await open();
    await fillAndSubmit(harness, el);

    const button = el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Reservando');
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    expect(reservations.create).toHaveBeenCalledTimes(1);
  });

  it('si otra persona reservó la habitación, actualiza la lista y avisa', async () => {
    reservations.create.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { message: 'Ocupada' } })),
    );
    const { harness, el } = await open();
    availability.findFree.mockReturnValue(of(free([room(22, '202')])));
    await fillAndSubmit(harness, el);

    expect(availability.findFree).toHaveBeenCalledTimes(2);
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('se acaba de reservar');
    const select = el.querySelector<HTMLSelectElement>('[formcontrolname="roomId"]')!;
    expect(select.options).toHaveLength(1);
    expect(select.options[select.selectedIndex].textContent).toContain('Habitación 202');
    // Se conservan los datos del huésped para reintentar.
    expect(el.querySelector<HTMLInputElement>('[formcontrolname="guestName"]')!.value).toContain(
      'Ana',
    );
  });

  it('muestra los mensajes de validación de la API', async () => {
    reservations.create.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { message: ['La habitación admite máximo 2 huéspedes'] },
          }),
      ),
    );
    const { harness, el } = await open();
    await fillAndSubmit(harness, el);
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('máximo 2 huéspedes');
    expect(el.querySelector('.done')).toBeNull();
  });
});
