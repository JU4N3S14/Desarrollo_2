
import { addDays } from '../availability/dates';

/** Meses de temporada alta: enero, junio, julio y diciembre. */
export const HIGH_SEASON_MONTHS = [1, 6, 7, 12] as const;

/** Recargo aplicado durante la temporada alta: 20 %. */
export const HIGH_SEASON_SURCHARGE = 0.2;

/**
 * Indica si una noche corresponde a un mes de temporada alta.
 * La fecha debe tener formato YYYY-MM-DD.
 */
export function isHighSeasonNight(date: string): boolean {
  const month = Number(date.slice(5, 7));
  return HIGH_SEASON_MONTHS.includes(
    month as (typeof HIGH_SEASON_MONTHS)[number],
  );
}

/**
 * Calcula el precio de una noche aplicando el recargo
 * cuando corresponde.
 */
export function calculateNightlyPrice(
  pricePerNight: number,
  date: string,
): number {
  if (!Number.isFinite(pricePerNight) || pricePerNight < 0) {
    throw new RangeError('La tarifa por noche no es válida');
  }

  const multiplier = isHighSeasonNight(date)
    ? 1 + HIGH_SEASON_SURCHARGE
    : 1;

  return pricePerNight * multiplier;
}

/**
 * Calcula el total de una reserva sumando cada noche.
 * La fecha de salida no se cobra.
 */
export function calculateReservationTotal(
  pricePerNight: number,
  checkIn: string,
  checkOut: string,
): number {
  if (checkIn >= checkOut) {
    throw new RangeError(
      'La fecha de salida debe ser posterior a la fecha de llegada',
    );
  }

  let total = 0;
  for (let date = checkIn; date < checkOut; date = addDays(date, 1)) {
    total += calculateNightlyPrice(pricePerNight, date);
  }

  return Math.round(total);
}

/**
 * Diferencia en COP al cambiar de habitación, solo por las noches que
 * faltan: positiva si la nueva es más cara, negativa si es más barata.
 */
export function calculateRoomChangeDifference(
  currentPricePerNight: number,
  newPricePerNight: number,
  changeDate: string,
  checkOut: string,
): number {
  return (
    calculateReservationTotal(newPricePerNight, changeDate, checkOut) -
    calculateReservationTotal(currentPricePerNight, changeDate, checkOut)
  );
}