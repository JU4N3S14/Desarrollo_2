import { ReservationStatus, StaffReservation } from '../app/core/models';

/** Reserva de prueba vista por el personal; se cambia solo lo que haga falta. */
export function staffReservation(overrides: Partial<StaffReservation> = {}): StaffReservation {
  return {
    id: 2,
    code: 'HB-TEST1234',
    roomId: 6,
    room: { id: 6, number: '201' },
    checkIn: '2026-12-15',
    checkOut: '2026-12-18',
    guests: 1,
    guestName: 'Laura Gómez',
    guestEmail: 'laura@example.com',
    status: ReservationStatus.InProgress,
    total: 936000,
    cancellationFee: 0,
    cancelledAt: null,
    checkedInAt: null,
    checkedOutAt: null,
    createdAt: '2026-12-01T15:00:00.000Z',
    updatedAt: '2026-12-01T15:00:00.000Z',
    ...overrides,
  };
}
