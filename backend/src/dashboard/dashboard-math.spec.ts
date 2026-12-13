import { RoomStatus } from '../rooms/room-status.enum';
import {
  countByStatus,
  monthBounds,
  occupancyRate,
  occupancySeries,
} from './dashboard-math';

describe('occupancyRate', () => {
  it('redondea el porcentaje', () => {
    expect(occupancyRate(2, 3)).toBe(67);
    expect(occupancyRate(15, 15)).toBe(100);
  });

  it('es 0 si no hay habitaciones', () => {
    expect(occupancyRate(0, 0)).toBe(0);
  });
});

describe('occupancySeries', () => {
  it('cuenta las habitaciones ocupadas por día sin contar el día de salida', () => {
    const series = occupancySeries('2026-12-30', 4, 10, [
      { roomId: 1, checkIn: '2026-12-29', checkOut: '2026-12-31' },
      { roomId: 2, checkIn: '2026-12-31', checkOut: '2027-01-02' },
      // Dos reservas de la misma habitación el mismo día cuentan una vez.
      { roomId: 2, checkIn: '2027-01-01', checkOut: '2027-01-03' },
    ]);
    expect(series).toEqual([
      { date: '2026-12-30', occupied: 1, total: 10 },
      { date: '2026-12-31', occupied: 1, total: 10 },
      { date: '2027-01-01', occupied: 1, total: 10 },
      { date: '2027-01-02', occupied: 1, total: 10 },
    ]);
  });
});

describe('countByStatus', () => {
  it('incluye en cero los estados que no aparecen', () => {
    expect(
      countByStatus([
        { status: RoomStatus.AVAILABLE, count: '12' },
        { status: RoomStatus.MAINTENANCE, count: 1 },
      ]),
    ).toEqual({ available: 12, occupied: 0, cleaning: 0, maintenance: 1 });
  });
});

describe('monthBounds', () => {
  it('calcula el mes actual y el anterior', () => {
    expect(monthBounds('2026-12-11')).toEqual({
      month: '2026-12',
      start: '2026-12-01',
      end: '2027-01-01',
      previousStart: '2026-11-01',
    });
  });

  it('en enero el mes anterior es diciembre del año pasado', () => {
    expect(monthBounds('2027-01-05').previousStart).toBe('2026-12-01');
  });
});
