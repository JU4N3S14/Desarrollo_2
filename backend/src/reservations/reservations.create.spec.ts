
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';

import { ReservationsService } from './reservations.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { Reservation } from './reservation.entity';
import { ReservationStatus } from './reservation-status.enum';
import { Room } from '../rooms/room.entity';
import { RoomStatus } from '../rooms/room-status.enum';

describe('ReservationsService - create', () => {
  let service: ReservationsService;

  let mockDataSource: {
    transaction: jest.Mock;
  };

  let mockManager: {
    query: jest.Mock;
    getRepository: jest.Mock;
  };

  let mockRoomRepository: {
    findOne: jest.Mock;
  };

  let mockReservationRepository: {
    createQueryBuilder: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };

  let mockQueryBuilder: {
    where: jest.Mock;
    andWhere: jest.Mock;
    getOne: jest.Mock;
  };

  const validDto: CreateReservationDto = {
    roomId: 6,
    checkIn: '2026-12-20',
    checkOut: '2026-12-23',
    guests: 2,
    guestName: 'Huésped de prueba',
    guestEmail: 'PRUEBA@EXAMPLE.COM',
  };

  const createRoom = (
    status: RoomStatus = RoomStatus.AVAILABLE,
  ): Room =>
    ({
      id: 6,
      number: '201',
      floor: 2,
      status,
      roomTypeId: 2,
      roomType: {
        id: 2,
        capacity: 2,
        pricePerNight: 260000,
      },
    }) as Room;

  beforeEach(() => {
    mockRoomRepository = {
      findOne: jest.fn(),
    };

    mockQueryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
    };

    mockReservationRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),

      create: jest.fn(
        (value: Partial<Reservation>) => value,
      ),

      save: jest.fn((value: Partial<Reservation>) => ({
        id: 1,
        ...value,
      })),
    };

    mockManager = {
      query: jest.fn().mockResolvedValue([]),

      getRepository: jest.fn((entity) => {
        if (entity === Room) {
          return mockRoomRepository;
        }

        if (entity === Reservation) {
          return mockReservationRepository;
        }

        throw new Error('Repositorio no esperado');
      }),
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

    mockRoomRepository.findOne.mockResolvedValue(createRoom());
  });

  it('crea correctamente una reserva', async () => {
    const result = await service.create(validDto);

    expect(result.id).toBe(1);
    expect(result.roomId).toBe(6);
    expect(result.status).toBe(ReservationStatus.CONFIRMED);
    expect(result.total).toBe(936000);
    expect(result.guestName).toBe('Huésped de prueba');
    expect(result.guestEmail).toBe('prueba@example.com');

    expect(mockManager.query).toHaveBeenCalledWith(
      'SELECT id FROM rooms WHERE id = $1 FOR UPDATE',
      [6],
    );

    expect(mockReservationRepository.save).toHaveBeenCalledTimes(1);
  });

  it('rechaza fechas con formato incorrecto', async () => {
    await expect(
      service.create({
        ...validDto,
        checkIn: '20-12-2026',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockDataSource.transaction).not.toHaveBeenCalled();
  });

  it('rechaza fechas inexistentes', async () => {
    await expect(
      service.create({
        ...validDto,
        checkIn: '2026-02-30',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockDataSource.transaction).not.toHaveBeenCalled();
  });

  it('rechaza cuando la fecha de salida es anterior a la llegada', async () => {
    await expect(
      service.create({
        ...validDto,
        checkIn: '2026-12-23',
        checkOut: '2026-12-20',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockDataSource.transaction).not.toHaveBeenCalled();
  });

  it('rechaza cuando la llegada y salida son el mismo día', async () => {
    await expect(
      service.create({
        ...validDto,
        checkIn: '2026-12-20',
        checkOut: '2026-12-20',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rechaza una fecha de llegada en el pasado', async () => {
    await expect(
      service.create({
        ...validDto,
        checkIn: '2020-01-01',
        checkOut: '2020-01-03',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockDataSource.transaction).not.toHaveBeenCalled();
  });

  it('rechaza una habitación inexistente', async () => {
    mockRoomRepository.findOne.mockResolvedValue(null);

    await expect(
      service.create(validDto),
    ).rejects.toThrow(NotFoundException);

    expect(mockReservationRepository.save).not.toHaveBeenCalled();
  });

  it('rechaza habitaciones en mantenimiento', async () => {
    mockRoomRepository.findOne.mockResolvedValue(
      createRoom(RoomStatus.MAINTENANCE),
    );

    await expect(
      service.create(validDto),
    ).rejects.toThrow(UnprocessableEntityException);

    expect(mockReservationRepository.save).not.toHaveBeenCalled();
  });

  it('rechaza más huéspedes que la capacidad de la habitación', async () => {
    await expect(
      service.create({
        ...validDto,
        guests: 3,
      }),
    ).rejects.toThrow(UnprocessableEntityException);

    expect(mockReservationRepository.save).not.toHaveBeenCalled();
  });

  it('rechaza fechas que se cruzan con otra reserva activa', async () => {
    mockQueryBuilder.getOne.mockResolvedValue({
      id: 10,
      roomId: 6,
    });

    await expect(
      service.create(validDto),
    ).rejects.toThrow(ConflictException);

    expect(mockReservationRepository.save).not.toHaveBeenCalled();
  });

  it('convierte una violación de código único en conflicto', async () => {
    const driverError = Object.assign(new Error('Unique violation'), {
      code: '23505',
    });

    const queryError = new QueryFailedError(
      'INSERT INTO reservations',
      [],
      driverError,
    );

    mockReservationRepository.save.mockRejectedValue(queryError);

    await expect(
      service.create(validDto),
    ).rejects.toThrow(ConflictException);
  });

  it('propaga errores de base de datos diferentes a código duplicado', async () => {
    const databaseError = new Error('Error de conexión');

    mockReservationRepository.save.mockRejectedValue(databaseError);

    await expect(
      service.create(validDto),
    ).rejects.toThrow('Error de conexión');
  });
});
