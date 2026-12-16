import { ConflictException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { ReservationStatus } from '../reservations/reservation-status.enum';
import { ReservationsService } from '../reservations/reservations.service';
import { RoomChange } from '../reservations/room-change.entity';
import { ConsumptionsService } from '../stock/consumptions.service';
import { BillingService } from './billing.service';

describe('BillingService', () => {
  const reservations = { findOne: jest.fn() };
  const consumptions = { findByReservation: jest.fn() };
  const roomChanges = { find: jest.fn() };
  let service: BillingService;

  const reservation = (status: ReservationStatus) => ({
    id: 2,
    checkIn: '2026-12-15',
    checkOut: '2026-12-18',
    status,
    total: 648000,
    room: { number: '101' },
  });

  beforeEach(() => {
    jest.resetAllMocks();
    consumptions.findByReservation.mockResolvedValue([]);
    roomChanges.find.mockResolvedValue([]);
    service = new BillingService(
      reservations as unknown as ReservationsService,
      consumptions as unknown as ConsumptionsService,
      roomChanges as unknown as Repository<RoomChange>,
    );
  });

  it.each([ReservationStatus.IN_PROGRESS, ReservationStatus.COMPLETED])(
    'arma la cuenta de una reserva %s',
    async (status) => {
      reservations.findOne.mockResolvedValue(reservation(status));
      consumptions.findByReservation.mockResolvedValue([
        { item: { name: 'Agua 500 ml' }, quantity: 2, unitPrice: 4000 },
      ]);

      const bill = await service.getBill(2);

      expect(bill.total).toBe(656000);
      expect(consumptions.findByReservation).toHaveBeenCalledWith(2);
      expect(roomChanges.find).toHaveBeenCalledWith({
        where: { reservationId: 2 },
        relations: { fromRoom: true, toRoom: true },
        order: { id: 'ASC' },
      });
    },
  );

  it.each([
    ReservationStatus.PENDING,
    ReservationStatus.CONFIRMED,
    ReservationStatus.CANCELLED,
  ])('lanza 409 si la reserva está %s', async (status) => {
    reservations.findOne.mockResolvedValue(reservation(status));
    await expect(service.getBill(2)).rejects.toBeInstanceOf(ConflictException);
    expect(roomChanges.find).not.toHaveBeenCalled();
  });

  it('propaga el 404 si la reserva no existe', async () => {
    reservations.findOne.mockRejectedValue(new NotFoundException());
    await expect(service.getBill(9)).rejects.toBeInstanceOf(NotFoundException);
  });
});
