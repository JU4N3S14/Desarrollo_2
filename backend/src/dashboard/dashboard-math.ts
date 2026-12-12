import { addDays, firstDayOfNextMonth } from '../availability/dates';
import { type OccupiedRange } from '../catalog/room-occupancy';
import { RoomStatus } from '../rooms/room-status.enum';

export interface DayOccupancy {
  date: string;
  occupied: number;
  total: number;
}

/** Porcentaje entero de ocupación; 0 si el hotel no tiene habitaciones. */
export function occupancyRate(occupied: number, total: number): number {
  return total > 0 ? Math.round((occupied / total) * 100) : 0;
}

/**
 * Habitaciones ocupadas cada día desde `from`, durante `days` días.
 * Una habitación cuenta una sola vez por día aunque tenga varias reservas.
 */
export function occupancySeries(
  from: string,
  days: number,
  totalRooms: number,
  ranges: OccupiedRange[],
): DayOccupancy[] {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(from, i);
    const rooms = new Set(
      ranges
        .filter((r) => r.checkIn <= date && date < r.checkOut)
        .map((r) => r.roomId),
    );
    return { date, occupied: rooms.size, total: totalRooms };
  });
}

/** Convierte las filas "estado, cantidad" en un conteo con todos los estados. */
export function countByStatus(
  rows: { status: RoomStatus; count: string | number }[],
): Record<RoomStatus, number> {
  const counts = Object.fromEntries(
    Object.values(RoomStatus).map((s) => [s, 0]),
  ) as Record<RoomStatus, number>;
  for (const row of rows) counts[row.status] = Number(row.count);
  return counts;
}

/** Límites del mes de `today` y del mes anterior, como fechas YYYY-MM-DD. */
export function monthBounds(today: string) {
  const month = today.slice(0, 7);
  const start = `${month}-01`;
  const [year, m] = month.split('-').map(Number);
  const previousStart =
    m === 1
      ? `${year - 1}-12-01`
      : `${year}-${String(m - 1).padStart(2, '0')}-01`;
  return { month, start, end: firstDayOfNextMonth(month), previousStart };
}
