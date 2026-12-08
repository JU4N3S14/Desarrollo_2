
import {
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { ReservationsService } from './reservations.service';
import { Reservation } from './reservation.entity';
import { ReservationStatus } from './reservation-status.enum';

describe('ReservationsService - cancel', () => {
  let service: ReservationsService;

  let mockDataSource: {
    transaction: jest.Mock;
  };

  let mockManager: {
    query: jest.Mock;
    getRepository: jest.Mock;
  };

  let mockRepository: {
    findOne: jest.Mock;
    save: jest.Mock;
  };

  const createReservation = (
    status: ReservationStatus,
  ): Reservation =>
    ({
      id: 1,
      code: 'HB-TEST1234',
      roomId: 6,
      checkIn: '2026-12-20',
      checkOut: '2026-12-23',
      guests: 2,
      guestName: 'Huésped de prueba',
      guestEmail: 'prueba@example.com',
      status,
      total: 936000,
      cancellationFee: 0,
      cancelledAt: null,
      room: {
        id: 6,
        roomType: {
          pricePerNight: 260000,
        },
      },
    }) as Reservation;

  beforeEach(() => {
    mockRepository = {
      findOne: jest.fn(),
      save: jest.fn(),
    };

    mockManager = {
      query: jest.fn().mockResolvedValue([]),
      getRepository: jest.fn().mockReturnValue(mockRepository),
    };

    mockDataSource = {
      transaction: jest.fn(
        (callback: (manager: typeof mockManager) => unknown) =>
          callback(mockManager),
      ),
    };

    service = new ReservationsService(
      mockDataSource as unknown as DataSource,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('cancela una reserva confirmada', async () => {
    const reservation = createReservation(
      ReservationStatus.CONFIRMED,
    );

    mockRepository.findOne.mockResolvedValue(reservation);
    mockRepository.save.mockImplementation(
      (value: Reservation): Reservation => value,
    );

    const result = await service.cancel(1);

    expect(result.status).toBe(ReservationStatus.CANCELLED);
    expect(result.cancelledAt).toBeInstanceOf(Date);
    expect(result.cancellationFee).toBe(0);
    expect(mockRepository.save).toHaveBeenCalledTimes(1);
  });

  it('cancela una reserva pendiente', async () => {
    const reservation = createReservation(
      ReservationStatus.PENDING,
    );

    mockRepository.findOne.mockResolvedValue(reservation);
    mockRepository.save.mockImplementation(
      (value: Reservation): Reservation => value,
    );

    const result = await service.cancel(1);

    expect(result.status).toBe(ReservationStatus.CANCELLED);
    expect(mockRepository.save).toHaveBeenCalledTimes(1);
  });

  it('rechaza una reserva inexistente', async () => {
    mockRepository.findOne.mockResolvedValue(null);

    await expect(service.cancel(999)).rejects.toThrow(
      NotFoundException,
    );

    expect(mockRepository.save).not.toHaveBeenCalled();
  });

  it('rechaza cancelar una reserva ya cancelada', async () => {
    const reservation = createReservation(
      ReservationStatus.CANCELLED,
    );

    mockRepository.findOne.mockResolvedValue(reservation);

    await expect(service.cancel(1)).rejects.toThrow(
      ConflictException,
    );

    expect(mockRepository.save).not.toHaveBeenCalled();
  });

  it('rechaza cancelar una reserva en curso', async () => {
    const reservation = createReservation(
      ReservationStatus.IN_PROGRESS,
    );

    mockRepository.findOne.mockResolvedValue(reservation);

    await expect(service.cancel(1)).rejects.toThrow(
      ConflictException,
    );

    expect(mockRepository.save).not.toHaveBeenCalled();
  });

  it('rechaza cancelar una reserva finalizada', async () => {
    const reservation = createReservation(
      ReservationStatus.COMPLETED,
    );

    mockRepository.findOne.mockResolvedValue(reservation);

    await expect(service.cancel(1)).rejects.toThrow(
      ConflictException,
    );

    expect(mockRepository.save).not.toHaveBeenCalled();
  });

  it('cobra la primera noche al cancelar después del plazo gratuito', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-19T15:00:00-05:00'));

    const reservation = createReservation(
      ReservationStatus.CONFIRMED,
    );

    mockRepository.findOne.mockResolvedValue(reservation);
    mockRepository.save.mockImplementation(
      (value: Reservation): Reservation => value,
    );

    const result = await service.cancel(1);

    expect(result.status).toBe(ReservationStatus.CANCELLED);
    expect(result.cancellationFee).toBe(312000);
    expect(result.cancelledAt).toEqual(
      new Date('2026-12-19T15:00:00-05:00'),
    );
    expect(mockRepository.save).toHaveBeenCalledTimes(1);
  });
});
