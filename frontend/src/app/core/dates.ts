/** Fecha local en formato YYYY-MM-DD (lo que usan los <input type="date">). */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return toIsoDate(new Date(y, m - 1, d + days));
}

/** Mes local (YYYY-MM) de una fecha. */
export function toIsoMonth(date: Date): string {
  return toIsoDate(date).slice(0, 7);
}

/** Suma (o resta) meses a un mes YYYY-MM. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  return toIsoMonth(new Date(y, m - 1 + delta, 1));
}
