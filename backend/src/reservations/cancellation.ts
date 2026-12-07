
import { calculateNightlyPrice } from './pricing';

/** Hora de check-in del hotel: 15:00, hora de Bogotá. */
export const CHECK_IN_HOUR = 15;

/** Horas de anticipación para cancelar sin cargo. */
export const FREE_CANCELLATION_HOURS = 48;

/**
 * Convierte una fecha de llegada y la hora de check-in
 * a un instante UTC.
 *
 * Bogotá utiliza UTC-5.
 */
export function getCheckInDateTime(checkIn: string): Date {
  const date = new Date(`${checkIn}T15:00:00-05:00`);

  if (Number.isNaN(date.getTime())) {
    throw new RangeError('La fecha de llegada no es válida');
  }

  return date;
}

/**
 * Calcula el instante límite para cancelar gratuitamente.
 */
export function getFreeCancellationDeadline(checkIn: string): Date {
  const checkInDateTime = getCheckInDateTime(checkIn);

  return new Date(
    checkInDateTime.getTime() -
      FREE_CANCELLATION_HOURS * 60 * 60 * 1000,
  );
}

/**
 * Indica si una cancelación todavía es gratuita.
 */
export function canCancelForFree(
  checkIn: string,
  cancellationDate: Date,
): boolean {
  if (Number.isNaN(cancellationDate.getTime())) {
    throw new RangeError('La fecha de cancelación no es válida');
  }

  return cancellationDate.getTime() <=
    getFreeCancellationDeadline(checkIn).getTime();
}

/**
 * Calcula el cargo por cancelación.
 * Si es gratuita, devuelve 0.
 * Si es tardía, cobra la primera noche.
 */
export function calculateCancellationFee(
  pricePerNight: number,
  checkIn: string,
  cancellationDate: Date,
): number {
  if (canCancelForFree(checkIn, cancellationDate)) {
    return 0;
  }

  return Math.round(calculateNightlyPrice(pricePerNight, checkIn));
}
