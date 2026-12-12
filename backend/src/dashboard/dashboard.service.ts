import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { addDays } from '../availability/dates';
import { HOTEL_TIME_ZONE, todayIn } from '../catalog/catalog.service';
import {
  OCCUPYING_STATUSES,
  ReservationStatus,
} from '../reservations/reservation-status.enum';
import { Reservation } from '../reservations/reservation.entity';
import { ReservationsService } from '../reservations/reservations.service';
import { Room } from '../rooms/room.entity';
import { RoomStatus } from '../rooms/room-status.enum';
import {
  countByStatus,
  DayOccupancy,
  monthBounds,
  occupancyRate,
  occupancySeries,
} from './dashboard-math';

/** Días que muestra la gráfica de ocupación, empezando hoy. */
export const OCCUPANCY_DAYS = 7;

export interface RecentReservation {
  id: number;
  code: string;
  guestName: string;
  roomNumber: string;
  checkIn: string;
  checkOut: string;
  status: ReservationStatus;
  total: number;
}

export interface DashboardSummary {
  date: string;
  month: string;
  rooms: { total: number; byStatus: Record<RoomStatus, number> };
  occupancy: {
    occupied: number;
    total: number;
    rate: number;
    days: DayOccupancy[];
  };
  reservations: {
    arrivalsToday: number;
    departuresToday: number;
    active: number;
    createdThisMonth: number;
    cancelledThisMonth: number;
  };
  revenue: { month: number; previousMonth: number; cancellationFees: number };
  recent: RecentReservation[];
}

interface StatsRow {
  arrivals: string;
  departures: string;
  active: string;
  created: string;
  cancelled: string;
  revenue_month: string;
  revenue_previous: string;
  fees_month: string;
}

/**
 * Ingresos de un mes: el total de las reservas que llegan ese mes y, de las
 * canceladas, solo el cargo por cancelación.
 */
const REVENUE = `CASE WHEN status = 'cancelled' THEN cancellation_fee ELSE total END`;

@Injectable()
export class DashboardService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly reservations: ReservationsService,
  ) {}

  async summary(now = new Date()): Promise<DashboardSummary> {
    const today = todayIn(HOTEL_TIME_ZONE, now);
    const bounds = monthBounds(today);

    const [statusRows, ranges, stats, recent] = await Promise.all([
      this.dataSource
        .getRepository(Room)
        .createQueryBuilder('room')
        .select('room.status', 'status')
        .addSelect('COUNT(*)', 'count')
        .groupBy('room.status')
        .getRawMany<{ status: RoomStatus; count: string }>(),
      this.reservations.findOccupiedRanges(
        today,
        addDays(today, OCCUPANCY_DAYS),
      ),
      this.stats(today, bounds),
      this.recent(),
    ]);

    const byStatus = countByStatus(statusRows);
    const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
    const days = occupancySeries(today, OCCUPANCY_DAYS, total, ranges);
    const occupied = days[0].occupied;

    return {
      date: today,
      month: bounds.month,
      rooms: { total, byStatus },
      occupancy: {
        occupied,
        total,
        rate: occupancyRate(occupied, total),
        days,
      },
      reservations: {
        arrivalsToday: Number(stats.arrivals),
        departuresToday: Number(stats.departures),
        active: Number(stats.active),
        createdThisMonth: Number(stats.created),
        cancelledThisMonth: Number(stats.cancelled),
      },
      revenue: {
        month: Number(stats.revenue_month),
        previousMonth: Number(stats.revenue_previous),
        cancellationFees: Number(stats.fees_month),
      },
      recent,
    };
  }

  private async stats(
    today: string,
    bounds: ReturnType<typeof monthBounds>,
  ): Promise<StatsRow> {
    const localDate = (column: string) => `(${column} AT TIME ZONE $7)::date`;
    const rows: StatsRow[] = await this.dataSource.query(
      `SELECT
         COUNT(*) FILTER (WHERE status::text = ANY($1) AND check_in = $2) AS arrivals,
         COUNT(*) FILTER (WHERE status <> 'cancelled' AND check_out = $2) AS departures,
         COUNT(*) FILTER (WHERE status::text = ANY($1) AND check_out > $2) AS active,
         COUNT(*) FILTER (WHERE ${localDate('created_at')} >= $3 AND ${localDate('created_at')} < $4) AS created,
         COUNT(*) FILTER (WHERE status = 'cancelled' AND ${localDate('cancelled_at')} >= $3 AND ${localDate('cancelled_at')} < $4) AS cancelled,
         COALESCE(SUM(${REVENUE}) FILTER (WHERE check_in >= $3 AND check_in < $4), 0) AS revenue_month,
         COALESCE(SUM(${REVENUE}) FILTER (WHERE check_in >= $5 AND check_in < $6), 0) AS revenue_previous,
         COALESCE(SUM(cancellation_fee) FILTER (WHERE status = 'cancelled' AND check_in >= $3 AND check_in < $4), 0) AS fees_month
       FROM reservations`,
      [
        [...OCCUPYING_STATUSES],
        today,
        bounds.start,
        bounds.end,
        bounds.previousStart,
        bounds.start,
        HOTEL_TIME_ZONE,
      ],
    );
    return rows[0];
  }

  private async recent(): Promise<RecentReservation[]> {
    const reservations = await this.dataSource.getRepository(Reservation).find({
      relations: { room: true },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: 5,
    });
    return reservations.map((r) => ({
      id: r.id,
      code: r.code,
      guestName: r.guestName,
      roomNumber: r.room.number,
      checkIn: r.checkIn,
      checkOut: r.checkOut,
      status: r.status,
      total: r.total,
    }));
  }
}
