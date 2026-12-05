import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from './api-error';
import { addDays, toIsoDate } from './dates';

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
});
