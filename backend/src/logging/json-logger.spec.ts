import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JsonLogger, levelsUpTo } from './json-logger';

describe('levelsUpTo', () => {
  it('incluye los niveles más graves que el indicado', () => {
    expect(levelsUpTo('warn')).toEqual(['fatal', 'error', 'warn']);
    expect(levelsUpTo('verbose')).toHaveLength(6);
  });

  it('usa "log" si no se indica o no existe', () => {
    const normal = ['fatal', 'error', 'warn', 'log'];
    expect(levelsUpTo(undefined)).toEqual(normal);
    expect(levelsUpTo('todo')).toEqual(normal);
  });
});

describe('JsonLogger', () => {
  let stdout: jest.SpyInstance;

  beforeEach(() => {
    stdout = jest.spyOn(process.stdout, 'write').mockReturnValue(true);
  });

  afterEach(() => jest.restoreAllMocks());

  const lines = () =>
    stdout.mock.calls.map(
      ([chunk]) => JSON.parse(String(chunk)) as Record<string, unknown>,
    );

  it('escribe cada registro como una línea JSON', () => {
    new JsonLogger().log('Servidor listo', 'Bootstrap');

    const [entry] = lines();
    expect(entry).toMatchObject({
      level: 'log',
      context: 'Bootstrap',
      message: 'Servidor listo',
    });
    expect(typeof entry.timestamp).toBe('number');
  });

  it('oculta contraseñas y tokens en los datos del registro', () => {
    new JsonLogger().log('Intento de ingreso', {
      email: 'a@b.co',
      password: 'secreta',
      accessToken: 'abc',
    });
    const text = JSON.stringify(lines()[0]);
    expect(text).toContain('a@b.co');
    expect(text).not.toContain('secreta');
    expect(text).not.toContain('"abc"');
  });

  it('no escribe los niveles por debajo del configurado', () => {
    const logger = new JsonLogger({ level: 'warn' });
    logger.log('informativo');
    logger.warn('advertencia');
    expect(lines().map((l) => l.message)).toEqual(['advertencia']);
  });

  it('guarda los registros también en un archivo', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'logs-')), 'nuevo', 'app.log');
    const logger = new JsonLogger({ file });
    logger.log('primero');
    logger.error('segundo');
    await logger.close();

    const saved = readFileSync(file, 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as { level: string; message: string });
    expect(saved.map((l) => [l.level, l.message])).toEqual([
      ['log', 'primero'],
      ['error', 'segundo'],
    ]);
  });

  it('close no falla si no hay archivo', async () => {
    await expect(new JsonLogger().close()).resolves.toBeUndefined();
  });
});
