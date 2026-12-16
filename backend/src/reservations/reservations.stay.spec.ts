import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { Room } from '../rooms/room.entity';
import { RoomStatus } from '../rooms/room-status.enum';
import { Reservation } from './reservation.entity';
import { ReservationStatus } from './reservation-status.enum';
import { ReservationsService } from './reservations.service';

describe('ReservationsService - estadía (consulta, check-in y check-out)', () => {
  let service: ReservationsService;
  let reservations: { findOne: jest.Mock; find: jest.Mock; save: jest.Mock };
  let rooms: { findOne: jest.Mock; update: jest.Mock };
  let manager: { query: jest.Mock; getRepository: jest.Mock };
  let dataSource: { transaction: jest.Mock; getRepository: jest.Mock };

  // 20 de diciembre de 2026, 3 p. m. en Bogotá (UTC-5): el día de llegada.
  const arrivalDay = new Date('2026-12-20T15:00:00-05:00');

  const reservation = (overrides: Partial<Reservation> = {}): Reservation =>
    ({
      id: 1,
      code: 'HB-TEST1234',
      roomId: 6,
      checkIn: '2026-12-20',
      checkOut: '2026-12-23',
      status: ReservationStatus.CONFIRMED,
      checkedInAt: null,
      checkedOutAt: null,
      ...overrides,
    }) as Reservation;

  const room = (status = RoomStatus.AVAILABLE): Room =>
    ({ id: 6, number: '203', status }) as Room;

  beforeEach(() => {
    reservations = {
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn((r: Reservation) => Promise.resolve(r)),
    };
    rooms = { findOne: jest.fn(), update: jest.fn() };
    manager = {
      query: jest.fn().mockResolvedValue([]),
      getRepository: jest.fn((entity: unknown) =>
        entity === Room ? rooms : reservations,
      ),
    };
    dataSource = {
      transaction: jest.fn((cb: (m: typeof manager) => unknown) =>
        cb(manager),
      ),
      getRepository: jest.fn().mockReturnValue(reservations),
    };
    service = new ReservationsService(dataSource as unknown as DataSource);
  });

  describe('checkIn', () => {
    it('pasa la reserva a en curso y ocupa la habitación', async () => {
      reservations.findOne.mockResolvedValue(reservation());
      rooms.findOne.mockResolvedValue(room());

      const result = await service.checkIn(1, arrivalDay);

      expect(result.status).toBe(ReservationStatus.IN_PROGRESS);
      expect(result.checkedInAt).toEqual(arrivalDay);
      expect(rooms.update).toHaveBeenCalledWith(6, {
        status: RoomStatus.OCCUPIED,
      });
      // Bloquea la reserva y la habitación.
      expect(manager.query).toHaveBeenCalledTimes(2);
    });

    it('lanza 404 si la reserva no existe', async () => {
      reservations.findOne.mockResolvedValue(null);
      await expect(service.checkIn(9, arrivalDay)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(reservations.save).not.toHaveBeenCalled();
    });

    it.each([
      ReservationStatus.PENDING,
      ReservationStatus.IN_PROGRESS,
      ReservationStatus.COMPLETED,
      ReservationStatus.CANCELLED,
    ])('lanza 409 si la reserva está %s', async (status) => {
      reservations.findOne.mockResolvedValue(reservation({ status }));
      await expect(service.checkIn(1, arrivalDay)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(rooms.update).not.toHaveBeenCalled();
    });

    it('lanza 422 antes del día de llegada', async () => {
      reservations.findOne.mockResolvedValue(reservation());
      await expect(
        service.checkIn(1, new Date('2026-12-19T12:00:00-05:00')),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(rooms.update).not.toHaveBeenCalled();
    });

    it('lanza 422 si ya llegó el día de salida', async () => {
      reservations.findOne.mockResolvedValue(reservation());
      await expect(
        service.checkIn(1, new Date('2026-12-23T12:00:00-05:00')),
      ).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it.each([
      RoomStatus.OCCUPIED,
      RoomStatus.CLEANING,
      RoomStatus.MAINTENANCE,
    ])('lanza 422 si la habitación está %s', async (status) => {
      reservations.findOne.mockResolvedValue(reservation());
      rooms.findOne.mockResolvedValue(room(status));
      await expect(service.checkIn(1, arrivalDay)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      expect(rooms.update).not.toHaveBeenCalled();
      expect(reservations.save).not.toHaveBeenCalled();
    });

    it('lanza 404 si la habitación ya no existe', async () => {
      reservations.findOne.mockResolvedValue(reservation());
      rooms.findOne.mockResolvedValue(null);
      await expect(service.checkIn(1, arrivalDay)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('checkOut', () => {
    it('finaliza la reserva y deja la habitación en limpieza', async () => {
      reservations.findOne.mockResolvedValue(
        reservation({ status: ReservationStatus.IN_PROGRESS }),
      );
      rooms.findOne.mockResolvedValue(room(RoomStatus.OCCUPIED));
      const departure = new Date('2026-12-23T10:00:00-05:00');

      const result = await service.checkOut(1, departure);

      expect(result.status).toBe(ReservationStatus.COMPLETED);
      expect(result.checkedOutAt).toEqual(departure);
      expect(rooms.update).toHaveBeenCalledWith(6, {
        status: RoomStatus.CLEANING,
      });
    });

    it('lanza 404 si la reserva no existe', async () => {
      reservations.findOne.mockResolvedValue(null);
      await expect(service.checkOut(9)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it.each([
      ReservationStatus.PENDING,
      ReservationStatus.CONFIRMED,
      ReservationStatus.COMPLETED,
      ReservationStatus.CANCELLED,
    ])('lanza 409 si la reserva está %s', async (status) => {
      reservations.findOne.mockResolvedValue(reservation({ status }));
      await expect(service.checkOut(1)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(rooms.update).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('sin filtros, ordena por llegada', async () => {
      reservations.find.mockResolvedValue([]);
      await service.findAll();
      expect(reservations.find).toHaveBeenCalledWith({
        where: {},
        relations: { room: true },
        order: { checkIn: 'ASC', id: 'ASC' },
      });
    });

    it('aplica los filtros y normaliza el código', async () => {
      reservations.find.mockResolvedValue([]);
      await service.findAll({
        status: ReservationStatus.CONFIRMED,
        arrivalDate: '2026-12-20',
        departureDate: '2026-12-23',
        code: ' hb-ab12 ',
      });
      expect(reservations.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: ReservationStatus.CONFIRMED,
            checkIn: '2026-12-20',
            checkOut: '2026-12-23',
            code: 'HB-AB12',
          },
        }),
      );
    });
  });

  describe('findOne', () => {
    it('devuelve la reserva con su habitación', async () => {
      const found = reservation();
      reservations.findOne.mockResolvedValue(found);
      await expect(service.findOne(1)).resolves.toBe(found);
    });

    it('lanza 404 si no existe', async () => {
      reservations.findOne.mockResolvedValue(null);
      await expect(service.findOne(9)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});