
import { DataSource } from 'typeorm';

import { ReservationsService } from './reservations.service';
import { Reservation } from './reservation.entity';
import { ReservationStatus } from './reservation-status.enum';

describe('ReservationsService - occupancy', () => {
  let service: ReservationsService;

  let mockQueryBuilder: {
    select: jest.Mock;
    where: jest.Mock;
    andWhere: jest.Mock;
    getMany: jest.Mock;
  };

  let mockRepository: {
    createQueryBuilder: jest.Mock;
  };

  let mockDataSource: {
    getRepository: jest.Mock;
  };

  beforeEach(() => {
    mockQueryBuilder = {
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };

    mockRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
    };

    mockDataSource = {
      getRepository: jest.fn().mockReturnValue(mockRepository),
    };

    service = new ReservationsService(
      mockDataSource as unknown as DataSource,
    );
  });

  describe('findOccupiedRoomIds', () => {
    it('devuelve los identificadores de habitaciones ocupadas', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([
        { roomId: 6 },
        { roomId: 7 },
        { roomId: 8 },
      ]);

      const result = await service.findOccupiedRoomIds(
        '2026-12-20',
        '2026-12-25',
      );

      expect(result).toEqual([6, 7, 8]);
    });

    it('elimina identificadores de habitaciones repetidos', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([
        { roomId: 6 },
        { roomId: 6 },
        { roomId: 7 },
        { roomId: 6 },
        { roomId: 8 },
      ]);

      const result = await service.findOccupiedRoomIds(
        '2026-12-20',
        '2026-12-25',
      );

      expect(result).toEqual([6, 7, 8]);
      expect(new Set(result).size).toBe(result.length);
    });

    it('devuelve un arreglo vacío cuando no hay reservas activas', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([]);

      const result = await service.findOccupiedRoomIds(
        '2026-12-20',
        '2026-12-25',
      );

      expect(result).toEqual([]);
    });

    it('consulta únicamente los estados que ocupan habitación', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([]);

      await service.findOccupiedRoomIds(
        '2026-12-20',
        '2026-12-25',
      );

      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'reservation.status IN (:...statuses)',
        {
          statuses: [
            ReservationStatus.PENDING,
            ReservationStatus.CONFIRMED,
            ReservationStatus.IN_PROGRESS,
          ],
        },
      );
    });

    it('aplica correctamente el rango de fechas solicitado', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([]);

      await service.findOccupiedRoomIds(
        '2026-12-20',
        '2026-12-25',
      );

      expect(mockQueryBuilder.andWhere).toHaveBeenNthCalledWith(
        1,
        'reservation.checkIn < :checkOut',
        { checkOut: '2026-12-25' },
      );

      expect(mockQueryBuilder.andWhere).toHaveBeenNthCalledWith(
        2,
        'reservation.checkOut > :checkIn',
        { checkIn: '2026-12-20' },
      );
    });
  });

  describe('findOccupiedRanges', () => {
    it('devuelve los rangos de fechas de las reservas activas', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([
        {
          roomId: 6,
          checkIn: '2026-12-20',
          checkOut: '2026-12-23',
        },
        {
          roomId: 7,
          checkIn: '2026-12-22',
          checkOut: '2026-12-25',
        },
      ]);

      const result = await service.findOccupiedRanges(
        '2026-12-01',
        '2027-01-01',
      );

      expect(result).toEqual([
        {
          roomId: 6,
          checkIn: '2026-12-20',
          checkOut: '2026-12-23',
        },
        {
          roomId: 7,
          checkIn: '2026-12-22',
          checkOut: '2026-12-25',
        },
      ]);
    });

    it('devuelve un arreglo vacío cuando no existen rangos ocupados', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([]);

      const result = await service.findOccupiedRanges(
        '2026-12-01',
        '2027-01-01',
      );

      expect(result).toEqual([]);
    });

    it('conserva las fechas originales de las reservas', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([
        {
          roomId: 9,
          checkIn: '2026-11-28',
          checkOut: '2026-12-05',
        },
      ]);

      const result = await service.findOccupiedRanges(
        '2026-12-01',
        '2027-01-01',
      );

      expect(result[0].checkIn).toBe('2026-11-28');
      expect(result[0].checkOut).toBe('2026-12-05');
    });

    it('aplica los límites de fechas para buscar rangos superpuestos', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([]);

      await service.findOccupiedRanges(
        '2026-12-01',
        '2027-01-01',
      );

      expect(mockQueryBuilder.andWhere).toHaveBeenNthCalledWith(
        1,
        'reservation.checkIn < :to',
        { to: '2027-01-01' },
      );

      expect(mockQueryBuilder.andWhere).toHaveBeenNthCalledWith(
        2,
        'reservation.checkOut > :from',
        { from: '2026-12-01' },
      );
    });

    it('consulta los estados de reserva que ocupan habitación', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([]);

      await service.findOccupiedRanges(
        '2026-12-01',
        '2027-01-01',
      );

      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'reservation.status IN (:...statuses)',
        {
          statuses: [
            ReservationStatus.PENDING,
            ReservationStatus.CONFIRMED,
            ReservationStatus.IN_PROGRESS,
          ],
        },
      );
    });
  });

  it('utiliza el repositorio de reservas para las consultas', async () => {
    mockQueryBuilder.getMany.mockResolvedValue([]);

    await service.findOccupiedRoomIds(
      '2026-12-20',
      '2026-12-25',
    );

    expect(mockDataSource.getRepository).toHaveBeenCalledWith(
      Reservation,
    );
  });
});
