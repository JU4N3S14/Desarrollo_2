
import {
  calculateNightlyPrice,
  calculateReservationTotal,
  isHighSeasonNight,
} from './pricing';

describe('Pricing', () => {
  describe('isHighSeasonNight', () => {
    it('identifica diciembre como temporada alta', () => {
      expect(isHighSeasonNight('2026-12-10')).toBe(true);
    });

    it('identifica enero como temporada alta', () => {
      expect(isHighSeasonNight('2027-01-15')).toBe(true);
    });

    it('identifica mayo como temporada normal', () => {
      expect(isHighSeasonNight('2027-05-15')).toBe(false);
    });
  });

  describe('calculateNightlyPrice', () => {
    it('aplica el recargo del 20 % en temporada alta', () => {
      expect(calculateNightlyPrice(100000, '2026-12-10'))
        .toBe(120000);
    });

    it('mantiene la tarifa normal fuera de temporada alta', () => {
      expect(calculateNightlyPrice(100000, '2026-05-10'))
        .toBe(100000);
    });

    it('rechaza tarifas negativas', () => {
      expect(() => calculateNightlyPrice(-100, '2026-05-10'))
        .toThrow(RangeError);
    });
  });

  describe('calculateReservationTotal', () => {
    it('suma correctamente noches de temporada normal y alta', () => {
      const total = calculateReservationTotal(
        100000,
        '2026-11-30',
        '2026-12-03',
      );

      expect(total).toBe(340000);
    });

    it('no cobra la fecha de salida', () => {
      const total = calculateReservationTotal(
        100000,
        '2026-05-01',
        '2026-05-02',
      );

      expect(total).toBe(100000);
    });

    it('rechaza fechas de salida anteriores o iguales a la llegada', () => {
      expect(() =>
        calculateReservationTotal(
          100000,
          '2026-05-10',
          '2026-05-10',
        ),
      ).toThrow(RangeError);
    });
  });
});
