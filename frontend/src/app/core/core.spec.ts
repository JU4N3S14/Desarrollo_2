import { HttpErrorResponse } from '@angular/common/http';
import { addDays, isIsoDate, shiftMonth, toIsoDate, toIsoMonth } from './dates';
import { countNights, estimateTotal, hasHighSeasonNights, isHighSeasonNight } from './pricing';
import { apiErrorMessage } from './api-error';

describe('apiErrorMessage', () => {
  it('une los mensajes de validación de NestJS', () => {
    const err = new HttpErrorResponse({
      status: 400,
      error: { message: ['guests must be an integer', 'minPrice must not be less than 0'] },
    });
    expect(apiErrorMessage(err)).toBe(
      'guests must be an integer. minPrice must not be less than 0',
    );
  });

  it('devuelve el mensaje cuando es un texto', () => {
    const err = new HttpErrorResponse({ status: 409, error: { message: 'Ya existe' } });
    expect(apiErrorMessage(err)).toBe('Ya existe');
  });

  it('detecta que el servidor no responde', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 0 }))).toContain('conectar');
  });

  it('usa un mensaje genérico en otros casos', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 500, error: null }))).toContain(
      'inesperado',
    );
    expect(apiErrorMessage(new Error('x'))).toContain('inesperado');
  });
});

describe('fechas', () => {
  it('toIsoDate usa la fecha local', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('addDays cruza meses y años', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-02-28', 2)).toBe('2026-03-02');
  });
  it('toIsoMonth devuelve el mes local', () => {
    expect(toIsoMonth(new Date(2026, 11, 31))).toBe('2026-12');
  });

  it('shiftMonth cruza años en ambos sentidos', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-05', 0)).toBe('2026-05');
  });

  it('isIsoDate solo acepta fechas reales YYYY-MM-DD', () => {
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('20/12/2026')).toBe(false);
    expect(isIsoDate('')).toBe(false);
  });
});

describe('estimación de precios', () => {
  it('temporada alta en enero, junio, julio y diciembre', () => {
    expect(['01', '06', '07', '12'].every((m) => isHighSeasonNight(`2026-${m}-15`))).toBe(true);
    expect(isHighSeasonNight('2026-05-15')).toBe(false);
  });

  it('cuenta las noches sin incluir la de salida', () => {
    expect(countNights('2026-12-30', '2027-01-02')).toBe(3);
  });

  it('suma cada noche con recargo del 20 % solo en temporada alta', () => {
    expect(estimateTotal(100000, '2026-05-30', '2026-06-02')).toBe(100000 * 2 + 120000);
    expect(estimateTotal(180000, '2026-05-10', '2026-05-11')).toBe(180000);
  });

  it('detecta si alguna noche cae en temporada alta', () => {
    expect(hasHighSeasonNights('2026-05-31', '2026-06-02')).toBe(true);
    // El día de salida no se cobra: salir el 1 de junio no tiene recargo.
    expect(hasHighSeasonNights('2026-05-30', '2026-06-01')).toBe(false);
  });
});
