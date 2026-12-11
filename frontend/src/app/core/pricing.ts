import { addDays } from './dates';

/**
 * Estimación del total de una estadía para mostrarla antes de reservar.
 * Replica la regla de backend/src/reservations/pricing.ts: si cambia allá,
 * hay que cambiarla aquí. El total definitivo siempre lo calcula el backend.
 */

/** Meses de temporada alta: enero, junio, julio y diciembre. */
export const HIGH_SEASON_MONTHS: readonly number[] = [1, 6, 7, 12];

/** Recargo de temporada alta: 20 %. */
export const HIGH_SEASON_SURCHARGE = 0.2;

export function isHighSeasonNight(isoDate: string): boolean {
  return HIGH_SEASON_MONTHS.includes(Number(isoDate.slice(5, 7)));
}

/** Noches entre llegada y salida (la de salida no se cuenta). */
export function countNights(checkIn: string, checkOut: string): number {
  let nights = 0;
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) nights++;
  return nights;
}

/** Suma cada noche aplicando el recargo cuando corresponde. */
export function estimateTotal(pricePerNight: number, checkIn: string, checkOut: string): number {
  let total = 0;
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
    total += pricePerNight * (isHighSeasonNight(d) ? 1 + HIGH_SEASON_SURCHARGE : 1);
  }
  return Math.round(total);
}

/** Indica si alguna noche de la estadía cae en temporada alta. */
export function hasHighSeasonNights(checkIn: string, checkOut: string): boolean {
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
    if (isHighSeasonNight(d)) return true;
  }
  return false;
}
