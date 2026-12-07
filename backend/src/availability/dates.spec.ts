import {
  addDays,
  daysOfMonth,
  firstDayOfNextMonth,
  MONTH_PATTERN,
  occupiedDaysInMonth,
} from './dates';

describe('fechas de disponibilidad', () => {
  it('addDays cruza meses y años', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('firstDayOfNextMonth pasa de diciembre a enero', () => {
    expect(firstDayOfNextMonth('2026-11')).toBe('2026-12-01');
    expect(firstDayOfNextMonth('2026-12')).toBe('2027-01-01');
  });

  it('daysOfMonth respeta la longitud del mes y los bisiestos', () => {
    expect(daysOfMonth('2026-12')).toHaveLength(31);
    expect(daysOfMonth('2026-04')).toHaveLength(30);
    expect(daysOfMonth('2026-02')).toHaveLength(28);
    expect(daysOfMonth('2028-02')).toHaveLength(29);
    expect(daysOfMonth('2026-12')[0]).toBe('2026-12-01');
  });

  it('occupiedDaysInMonth deja libre el día de salida', () => {
    const days = daysOfMonth('2026-12');
    expect(occupiedDaysInMonth(days, '2026-12-10', '2026-12-13')).toEqual([
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ]);
  });

  it('occupiedDaysInMonth recorta estancias que vienen o siguen en otro mes', () => {
    const days = daysOfMonth('2026-12');
    expect(occupiedDaysInMonth(days, '2026-11-29', '2026-12-02')).toEqual([
      '2026-12-01',
    ]);
    expect(occupiedDaysInMonth(days, '2026-12-30', '2027-01-03')).toEqual([
      '2026-12-30',
      '2026-12-31',
    ]);
    expect(occupiedDaysInMonth(days, '2027-01-02', '2027-01-04')).toEqual([]);
  });

  it('MONTH_PATTERN solo acepta YYYY-MM válidos', () => {
    expect(MONTH_PATTERN.test('2026-12')).toBe(true);
    expect(MONTH_PATTERN.test('2026-13')).toBe(false);
    expect(MONTH_PATTERN.test('2026-1')).toBe(false);
    expect(MONTH_PATTERN.test('diciembre')).toBe(false);
  });
});
