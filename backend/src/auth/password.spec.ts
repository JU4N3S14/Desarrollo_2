import { hashPassword, verifyPassword } from './password';

describe('password', () => {
  it('genera un hash distinto cada vez y lo valida', () => {
    const a = hashPassword('Secreta123');
    const b = hashPassword('Secreta123');
    expect(a).not.toBe(b);
    expect(a.startsWith('scrypt$')).toBe(true);
    expect(verifyPassword('Secreta123', a)).toBe(true);
    expect(verifyPassword('Secreta123', b)).toBe(true);
  });

  it('rechaza una contraseña incorrecta', () => {
    expect(verifyPassword('otra', hashPassword('Secreta123'))).toBe(false);
  });

  it.each([
    ['vacío', ''],
    ['otro algoritmo', 'bcrypt$abc$def'],
    ['sin hash', 'scrypt$abc'],
    ['hash de otro largo', 'scrypt$abc$00ff'],
  ])('rechaza un hash guardado inválido (%s)', (_caso, stored) => {
    expect(verifyPassword('Secreta123', stored)).toBe(false);
  });
});
