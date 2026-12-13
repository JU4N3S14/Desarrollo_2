import { DataSource } from 'typeorm';
import { ReservationStatus } from '../reservations/reservation-status.enum';
import { ReservationsService } from '../reservations/reservations.service';
import { RoomStatus } from '../rooms/room-status.enum';
import { DashboardService, OCCUPANCY_DAYS } from './dashboard.service';

describe('DashboardService', () => {
  const statusQuery = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn(),
  };
  const reservationRepo = { find: jest.fn() };
  const dataSource = {
    getRepository: jest.fn((entity: { name: string }) =>
      entity.name === 'Room'
        ? { createQueryBuilder: () => statusQuery }
        : reservationRepo,
    ),
    query: jest.fn(),
  };
  const reservations = { findOccupiedRanges: jest.fn() };
  const service = new DashboardService(
    dataSource as unknown as DataSource,
    reservations as unknown as ReservationsService,
  );

  // 11 de diciembre de 2026 a las 10:00 en Bogotá.
  const now = new Date('2026-12-11T15:00:00Z');

  beforeEach(() => {
    jest.clearAllMocks();
    statusQuery.getRawMany.mockResolvedValue([
      { status: RoomStatus.AVAILABLE, count: '3' },
      { status: RoomStatus.MAINTENANCE, count: '1' },
    ]);
    reservations.findOccupiedRanges.mockResolvedValue([
      { roomId: 1, checkIn: '2026-12-10', checkOut: '2026-12-12' },
      { roomId: 2, checkIn: '2026-12-11', checkOut: '2026-12-14' },
    ]);
    dataSource.query.mockResolvedValue([
      {
        arrivals: '1',
        departures: '0',
        active: '4',
        created: '6',
        cancelled: '2',
        revenue_month: '1250000',
        revenue_previous: '900000',
        fees_month: '180000',
      },
    ]);
    reservationRepo.find.mockResolvedValue([
      {
        id: 9,
        code: 'HB-ABC',
        guestName: 'Ana',
        room: { number: '101' },
        checkIn: '2026-12-20',
        checkOut: '2026-12-22',
        status: ReservationStatus.CONFIRMED,
        total: 360000,
      },
    ]);
  });

  it('resume ocupación, reservas e ingresos del día del hotel', async () => {
    const summary = await service.summary(now);

    expect(reservations.findOccupiedRanges).toHaveBeenCalledWith(
      '2026-12-11',
      '2026-12-18',
    );
    expect(summary.date).toBe('2026-12-11');
    expect(summary.month).toBe('2026-12');
    expect(summary.rooms).toEqual({
      total: 4,
      byStatus: { available: 3, occupied: 0, cleaning: 0, maintenance: 1 },
    });
    expect(summary.occupancy).toMatchObject({
      occupied: 2,
      total: 4,
      rate: 50,
    });
    expect(summary.occupancy.days).toHaveLength(OCCUPANCY_DAYS);
    expect(summary.occupancy.days[1]).toEqual({
      date: '2026-12-12',
      occupied: 1,
      total: 4,
    });
    expect(summary.reservations).toEqual({
      arrivalsToday: 1,
      departuresToday: 0,
      active: 4,
      createdThisMonth: 6,
      cancelledThisMonth: 2,
    });
    expect(summary.revenue).toEqual({
      month: 1250000,
      previousMonth: 900000,
      cancellationFees: 180000,
    });
    expect(summary.recent).toEqual([
      {
        id: 9,
        code: 'HB-ABC',
        guestName: 'Ana',
        roomNumber: '101',
        checkIn: '2026-12-20',
        checkOut: '2026-12-22',
        status: ReservationStatus.CONFIRMED,
        total: 360000,
      },
    ]);
  });

  it('consulta las estadísticas con los límites del mes', async () => {
    await service.summary(now);
    const [, params] = dataSource.query.mock.calls[0] as [string, unknown[]];
    expect(params).toEqual([
      ['pending', 'confirmed', 'in_progress'],
      '2026-12-11',
      '2026-12-01',
      '2027-01-01',
      '2026-11-01',
      '2026-12-01',
      'America/Bogota',
    ]);
  });
});
