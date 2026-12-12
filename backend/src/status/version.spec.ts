import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildVersionInfo,
  readPackageVersion,
  resolveCommit,
  UNKNOWN,
} from './version';

describe('readPackageVersion', () => {
  it('lee la versión del package.json del backend', () => {
    expect(readPackageVersion()).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('busca el package.json en las carpetas de arriba', () => {
    const root = mkdtempSync(join(tmpdir(), 'version-'));
    writeFileSync(join(root, 'package.json'), '{"version":"9.8.7"}');
    expect(readPackageVersion(join(root, 'dist', 'src'))).toBe('9.8.7');
  });

  it('responde desconocido si el package.json no tiene versión', () => {
    const root = mkdtempSync(join(tmpdir(), 'version-'));
    writeFileSync(join(root, 'package.json'), '{}');
    expect(readPackageVersion(root)).toBe(UNKNOWN);
  });
});

describe('resolveCommit', () => {
  const noGit = () => {
    throw new Error('sin git');
  };

  it('prefiere la variable de entorno y la acorta a 7 caracteres', () => {
    expect(resolveCommit({ GIT_COMMIT: 'abcdef1234567' }, noGit)).toBe(
      'abcdef1',
    );
    expect(resolveCommit({ RENDER_GIT_COMMIT: '9999999aaa' }, noGit)).toBe(
      '9999999',
    );
  });

  it('usa el repositorio local si no hay variable', () => {
    expect(resolveCommit({}, () => '1234567890abcdef\n')).toBe('1234567');
  });

  it('responde desconocido si no hay variable ni git', () => {
    expect(resolveCommit({}, noGit)).toBe(UNKNOWN);
    expect(resolveCommit({}, () => '')).toBe(UNKNOWN);
  });
});

describe('buildVersionInfo', () => {
  it('reúne versión, commit, entorno y hora de arranque', () => {
    const now = new Date('2026-12-11T15:00:00Z');
    expect(
      buildVersionInfo({ GIT_COMMIT: 'abc1234', NODE_ENV: 'production' }, now),
    ).toEqual({
      version: readPackageVersion(),
      commit: 'abc1234',
      environment: 'production',
      startedAt: '2026-12-11T15:00:00.000Z',
    });
    expect(buildVersionInfo({ GIT_COMMIT: 'abc1234' }, now).environment).toBe(
      'development',
    );
  });
});
