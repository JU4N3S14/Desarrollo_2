import { ConsoleLogger, LogLevel } from '@nestjs/common';
import { createWriteStream, mkdirSync, type WriteStream } from 'node:fs';
import { dirname } from 'node:path';

type JsonLogOptions = Parameters<ConsoleLogger['printAsJson']>[1];

/** Campos que nunca se escriben en los registros. */
export const REDACTED_FIELDS = [
  'password',
  'passwordHash',
  'accessToken',
  'authorization',
  'cookie',
];

const LEVELS: LogLevel[] = [
  'fatal',
  'error',
  'warn',
  'log',
  'debug',
  'verbose',
];

/** Niveles desde el más grave hasta el indicado, p. ej. "warn" da fatal, error y warn. */
export function levelsUpTo(level: string | undefined): LogLevel[] {
  const index = LEVELS.indexOf((level ?? 'log') as LogLevel);
  return LEVELS.slice(0, index === -1 ? LEVELS.indexOf('log') + 1 : index + 1);
}

/**
 * Escribe cada registro como una línea JSON en la consola y, si se indica un
 * archivo, también lo agrega al final de ese archivo.
 */
export class JsonLogger extends ConsoleLogger {
  private readonly file?: WriteStream;

  constructor(options: { file?: string; level?: string } = {}) {
    super({
      json: true,
      colors: false,
      logLevels: levelsUpTo(options.level),
      redact: REDACTED_FIELDS,
    });
    if (options.file) {
      mkdirSync(dirname(options.file), { recursive: true });
      this.file = createWriteStream(options.file, { flags: 'a' });
    }
  }

  protected override printAsJson(
    message: unknown,
    options: JsonLogOptions,
  ): void {
    super.printAsJson(message, options);
    this.file?.write(
      `${JSON.stringify(this.getJsonLogObject(message, options))}\n`,
    );
  }

  /** Cierra el archivo; se usa al apagar la app y en las pruebas. */
  close(): Promise<void> {
    return new Promise((resolve) =>
      this.file ? this.file.end(resolve) : resolve(),
    );
  }
}
