import { ReservationStatus } from '../reservations/reservation-status.enum';
import { Reservation } from '../reservations/reservation.entity';
import { RoomChange } from '../reservations/room-change.entity';
import { Room } from '../rooms/room.entity';
import { MinibarConsumption } from '../stock/minibar-consumption.entity';
import { buildBill } from './bill';

describe('buildBill', () => {
  const reservation = (overrides: Partial<Reservation> = {}): Reservation =>
    ({
      id: 2,
      code: 'HB-TEST1234',
      guestName: 'Huésped de prueba',
      guestEmail: 'prueba@example.com',
      checkIn: '2026-12-15',
      checkOut: '2026-12-18',
      status: ReservationStatus.COMPLETED,
      total: 648000,
      room: { number: '101' },
      ...overrides,
    }) as Reservation;

  const change = (from: string, to: string, priceDifference: number) =>
    ({
      effectiveDate: '2026-12-16',
      fromRoom: { number: from },
      toRoom: { number: to },
      reason: 'Aire dañado',
      priceDifference,
    }) as RoomChange;

  const consumption = (name: string, quantity: number, unitPrice: number) =>
    ({
      item: { name, unitPrice: 99999 },
      quantity,
      unitPrice,
    }) as MinibarConsumption;

  it('sin cambios ni consumos, cobra solo el alojamiento', () => {
    const bill = buildBill(reservation(), [], []);

    expect(bill.nights).toBe(3);
    expect(bill.lodging).toEqual({ roomNumber: '101', amount: 648000 });
    expect(bill.consumptionsTotal).toBe(0);
    expect(bill.total).toBe(648000);
  });

  it('separa el alojamiento inicial de los cambios de habitación', () => {
    const bill = buildBill(
      reservation({ total: 1000000, room: { number: '205' } as Room }),
      [change('101', '305', 648000), change('305', '205', -296000)],
      [],
    );

    expect(bill.roomNumber).toBe('205');
    expect(bill.lodging).toEqual({ roomNumber: '101', amount: 648000 });
    expect(bill.roomChanges.map((c) => c.amount)).toEqual([648000, -296000]);
    expect(bill.lodgingTotal).toBe(1000000);
    expect(bill.total).toBe(1000000);
  });

  it('suma los consumos con el precio que tenían al registrarse', () => {
    const bill = buildBill(
      reservation(),
      [],
      [
        consumption('Agua 500 ml', 2, 4000),
        consumption('Chocolatina', 1, 3500),
      ],
    );

    expect(bill.consumptions[0]).toEqual({
      name: 'Agua 500 ml',
      quantity: 2,
      unitPrice: 4000,
      amount: 8000,
    });
    expect(bill.consumptionsTotal).toBe(11500);
    expect(bill.total).toBe(659500);
  });

  it.each([
    { status: ReservationStatus.IN_PROGRESS, isFinal: false },
    { status: ReservationStatus.COMPLETED, isFinal: true },
  ])('con la reserva $status, isFinal es $isFinal', ({ status, isFinal }) => {
    expect(buildBill(reservation({ status }), [], []).isFinal).toBe(isFinal);
  });
});