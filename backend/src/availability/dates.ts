/** Utilidades de fechas YYYY-MM-DD (sin zona horaria: se trabaja en UTC). */

const DAY_MS = 86_400_000;

export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Suma días a una fecha YYYY-MM-DD. */
export function addDays(isoDate: string, days: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS;
  return new Date(ms).toISOString().slice(0, 10);
}

/** Primer día del mes siguiente a un mes YYYY-MM. */
export function firstDayOfNextMonth(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return m === 12
    ? `${year + 1}-01-01`
    : `${year}-${String(m + 1).padStart(2, '0')}-01`;
}

/** Todos los días (YYYY-MM-DD) de un mes YYYY-MM. */
export function daysOfMonth(month: string): string[] {
  const days: string[] = [];
  const end = firstDayOfNextMonth(month);
  for (let d = `${month}-01`; d < end; d = addDays(d, 1)) days.push(d);
  return days;
}

/**
 * Días del mes que una estancia ocupa: desde `checkIn` hasta la víspera de
 * `checkOut` (el día de salida la habitación queda libre).
 */
export function occupiedDaysInMonth(
  days: string[],
  checkIn: string,
  checkOut: string,
): string[] {
  return days.filter((d) => d >= checkIn && d < checkOut);
}
