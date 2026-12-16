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
import { RoomChange } from './room-change.entity';

describe('ReservationsService - cambio de habitación', () => {
  let service: ReservationsService;
  let queryBuilder: {
    where: jest.Mock;
    andWhere: jest.Mock;
    getOne: jest.Mock;
  };
  let reservations: {
    findOne: jest.Mock;
    save: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let rooms: { findOne: jest.Mock; update: jest.Mock };
  let roomChanges: { save: jest.Mock };
  let manager: { query: jest.Mock; getRepository: jest.Mock };

  // Segundo día de la estadía: quedan dos noches (21 y 22 de diciembre).
  const secondDay = new Date('2026-12-21T10:00:00-05:00');
  const userId = 2;
  const reservation = (overrides: Partial<Reservation> = {}): Reservation =>
    ({
      id: 1,
      roomId: 1,
      checkIn: '2026-12-20',
      checkOut: '2026-12-23',
      guests: 1,
      status: ReservationStatus.IN_PROGRESS,
      total: 648000,
      ...overrides,
    }) as Reservation;

  const room = (
    id: number,
    number: string,
    status: RoomStatus,
    pricePerNight: number,
    capacity: number,
  ): Room =>
    ({ id, number, status, roomType: { pricePerNight, capacity } }) as Room;

  /** Define qué habitación devuelve la base según el id que se busque. */
  const givenRooms = (...list: Room[]) =>
    rooms.findOne.mockImplementation(({ where }: { where: { id: number } }) =>
      Promise.resolve(list.find((r) => r.id === where.id) ?? null),
    );

  const expectNoChanges = () => {
    expect(rooms.update).not.toHaveBeenCalled();
    expect(roomChanges.save).not.toHaveBeenCalled();
    expect(reservations.save).not.toHaveBeenCalled();
  };
    beforeEach(() => {
    queryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
    };
    reservations = {
      findOne: jest.fn().mockResolvedValue(reservation()),
      save: jest.fn((r: Reservation) => Promise.resolve(r)),
      createQueryBuilder: jest.fn(() => queryBuilder),
    };
    rooms = { findOne: jest.fn(), update: jest.fn() };
    roomChanges = { save: jest.fn() };
    manager = {
      query: jest.fn().mockResolvedValue([]),
      getRepository: jest.fn((entity: unknown) => {
        if (entity === Room) return rooms;
        if (entity === RoomChange) return roomChanges;
        return reservations;
      }),
    };
    const dataSource = {
      transaction: jest.fn((cb: (m: typeof manager) => unknown) =>
        cb(manager),
      ),
    };
    service = new ReservationsService(dataSource as unknown as DataSource);

    givenRooms(
      room(1, '101', RoomStatus.OCCUPIED, 180000, 1),
      room(15, '305', RoomStatus.AVAILABLE, 450000, 4),
    );
  });
    it('mueve al huésped, ajusta el total y guarda el historial', async () => {
    const result = await service.changeRoom(
      1,
      { roomId: 15, reason: '  Aire dañado  ' },
      userId,
      secondDay,
    );

    expect(result.roomId).toBe(15);
    expect(result.total).toBe(1296000);
    expect(rooms.update).toHaveBeenCalledWith(1, {
      status: RoomStatus.CLEANING,
    });
    expect(rooms.update).toHaveBeenCalledWith(15, {
      status: RoomStatus.OCCUPIED,
    });
    expect(roomChanges.save).toHaveBeenCalledWith({
      reservationId: 1,
      fromRoomId: 1,
      toRoomId: 15,
      changedById: userId,
      reason: 'Aire dañado',
      effectiveDate: '2026-12-21',
      priceDifference: 648000,
    });
  });

  it('baja el total si la habitación nueva es más barata', async () => {
    reservations.findOne.mockResolvedValue(
      reservation({ roomId: 15, total: 1620000 }),
    );
    givenRooms(
      room(1, '101', RoomStatus.AVAILABLE, 180000, 1),
      room(15, '305', RoomStatus.OCCUPIED, 450000, 4),
    );

    const result = await service.changeRoom(
      1,
      { roomId: 1, reason: 'Prefiere una más económica' },
      userId,
      secondDay,
    );

    expect(result.total).toBe(972000);
  });
    it.each([
    { from: 1, to: 15 },
    { from: 15, to: 1 },
  ])(
    'bloquea primero la habitación de menor id ($from → $to)',
    async ({ from, to }) => {
      reservations.findOne.mockResolvedValue(reservation({ roomId: from }));
      givenRooms(
        room(from, 'A', RoomStatus.OCCUPIED, 180000, 2),
        room(to, 'B', RoomStatus.AVAILABLE, 180000, 2),
      );

      await service.changeRoom(
        1,
        { roomId: to, reason: 'Ruido' },
        userId,
        secondDay,
      );

      const lockRoomSql = 'SELECT id FROM rooms WHERE id = $1 FOR UPDATE';
      const roomLocks = manager.query.mock.calls.filter(
        ([sql]) => sql === lockRoomSql,
      );
      expect(roomLocks).toEqual([
        [lockRoomSql, [1]],
        [lockRoomSql, [15]],
      ]);
    },
  );
    it('lanza 404 si la reserva no existe', async () => {
    reservations.findOne.mockResolvedValue(null);
    await expect(
      service.changeRoom(9, { roomId: 15, reason: 'Ruido' }, userId, secondDay),
    ).rejects.toBeInstanceOf(NotFoundException);
    expectNoChanges();
  });

  it('lanza 404 si la habitación nueva no existe', async () => {
    await expect(
      service.changeRoom(1, { roomId: 99, reason: 'Ruido' }, userId, secondDay),
    ).rejects.toBeInstanceOf(NotFoundException);
    expectNoChanges();
  });

  it.each([
    ReservationStatus.PENDING,
    ReservationStatus.CONFIRMED,
    ReservationStatus.COMPLETED,
    ReservationStatus.CANCELLED,
  ])('lanza 409 si la reserva está %s', async (status) => {
    reservations.findOne.mockResolvedValue(reservation({ status }));
    await expect(
      service.changeRoom(1, { roomId: 15, reason: 'Ruido' }, userId, secondDay),
    ).rejects.toBeInstanceOf(ConflictException);
    expectNoChanges();
  });

  it('lanza 422 el día de salida, porque ya no quedan noches', async () => {
    await expect(
      service.changeRoom(
        1,
        { roomId: 15, reason: 'Ruido' },
        userId,
        new Date('2026-12-23T08:00:00-05:00'),
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expectNoChanges();
  });

  it('lanza 422 si el huésped ya está en esa habitación', async () => {
    await expect(
      service.changeRoom(1, { roomId: 1, reason: 'Ruido' }, userId, secondDay),
    ).rejects.toThrow('El huésped ya está en esa habitación');
    expectNoChanges();
  });
    it.each([RoomStatus.OCCUPIED, RoomStatus.CLEANING, RoomStatus.MAINTENANCE])(
    'lanza 422 si la habitación nueva está %s',
    async (status) => {
      givenRooms(
        room(1, '101', RoomStatus.OCCUPIED, 180000, 1),
        room(15, '305', status, 450000, 4),
      );
      await expect(
        service.changeRoom(
          1,
          { roomId: 15, reason: 'Ruido' },
          userId,
          secondDay,
        ),
      ).rejects.toThrow('no está lista');
      expectNoChanges();
    },
  );

  it('lanza 422 si los huéspedes no caben', async () => {
    reservations.findOne.mockResolvedValue(reservation({ guests: 5 }));
    await expect(
      service.changeRoom(1, { roomId: 15, reason: 'Ruido' }, userId, secondDay),
    ).rejects.toThrow('La habitación admite máximo 4 huéspedes');
    expectNoChanges();
  });

  it('lanza 409 si otra reserva necesita la habitación nueva', async () => {
    queryBuilder.getOne.mockResolvedValue(reservation({ id: 2, roomId: 15 }));
    await expect(
      service.changeRoom(1, { roomId: 15, reason: 'Ruido' }, userId, secondDay),
    ).rejects.toBeInstanceOf(ConflictException);
    expectNoChanges();
  });
});