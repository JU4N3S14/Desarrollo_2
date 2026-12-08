
import {
  canCancelForFree,
  calculateCancellationFee,
  getCheckInDateTime,
  getFreeCancellationDeadline,
} from './cancellation';

describe('Cancellation', () => {
  const checkIn = '2026-12-20';

  describe('getCheckInDateTime', () => {
    it('establece el check-in a las 3:00 p. m. de Bogotá', () => {
      const result = getCheckInDateTime(checkIn);

      // Bogotá UTC-5: 15:00 equivale a 20:00 UTC.
      expect(result.toISOString()).toBe('2026-12-20T20:00:00.000Z');
    });
  });

  describe('getFreeCancellationDeadline', () => {
    it('calcula el límite exactamente 48 horas antes', () => {
      const deadline = getFreeCancellationDeadline(checkIn);

      expect(deadline.toISOString()).toBe('2026-12-18T20:00:00.000Z');
    });
  });

  describe('canCancelForFree', () => {
    it('permite cancelar exactamente en el límite de 48 horas', () => {
      const cancellationDate = new Date('2026-12-18T20:00:00.000Z');

      expect(canCancelForFree(checkIn, cancellationDate)).toBe(true);
    });

    it('permite cancelar antes del límite', () => {
      const cancellationDate = new Date('2026-12-18T19:00:00.000Z');

      expect(canCancelForFree(checkIn, cancellationDate)).toBe(true);
    });

    it('no permite cancelar gratuitamente después del límite', () => {
      const cancellationDate = new Date('2026-12-18T20:00:01.000Z');

      expect(canCancelForFree(checkIn, cancellationDate)).toBe(false);
    });

    it('rechaza una fecha de cancelación inválida', () => {
      const invalidDate = new Date('fecha-invalida');

      expect(() => canCancelForFree(checkIn, invalidDate))
        .toThrow(RangeError);
    });
  });

  describe('calculateCancellationFee', () => {
    it('no cobra si la cancelación es gratuita', () => {
      const cancellationDate = new Date('2026-12-18T19:00:00.000Z');

      expect(
        calculateCancellationFee(100000, checkIn, cancellationDate),
      ).toBe(0);
    });

    it('cobra la primera noche con recargo en temporada alta', () => {
      const cancellationDate = new Date('2026-12-18T20:00:01.000Z');

      expect(
        calculateCancellationFee(100000, checkIn, cancellationDate),
      ).toBe(120000);
    });

    it('cobra la tarifa normal fuera de temporada alta', () => {
      const cancellationDate = new Date('2026-05-18T20:00:01.000Z');

      expect(
        calculateCancellationFee(
          100000,
          '2026-05-20',
          cancellationDate,
        ),
      ).toBe(100000);
    });
  });
});
