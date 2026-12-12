import { DEV_JWT_SECRET, jwtSecret } from './jwt-secret';

describe('jwtSecret', () => {
  it('usa la clave configurada', () => {
    expect(jwtSecret('mi-clave', 'production')).toBe('mi-clave');
  });

  it('usa la clave de desarrollo si no hay una configurada', () => {
    expect(jwtSecret(undefined, 'development')).toBe(DEV_JWT_SECRET);
    expect(jwtSecret('', undefined)).toBe(DEV_JWT_SECRET);
  });

  it('exige la clave en producción', () => {
    expect(() => jwtSecret(undefined, 'production')).toThrow('JWT_SECRET');
  });
});
