import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface VersionInfo {
  version: string;
  commit: string;
  environment: string;
  startedAt: string;
}

export const UNKNOWN = 'desconocido';

/**
 * Variables con el commit desplegado. GIT_COMMIT se define a mano o en la CI;
 * las demás las agregan automáticamente algunos servicios de despliegue.
 */
const COMMIT_VARIABLES = [
  'GIT_COMMIT',
  'RENDER_GIT_COMMIT',
  'RAILWAY_GIT_COMMIT_SHA',
  'VERCEL_GIT_COMMIT_SHA',
  'SOURCE_VERSION',
];

/** Busca el package.json del backend subiendo desde esta carpeta (sirve en src y en dist). */
export function readPackageVersion(from = __dirname): string {
  let dir = from;
  for (;;) {
    const file = join(dir, 'package.json');
    if (existsSync(file)) {
      const pkg = JSON.parse(readFileSync(file, 'utf8')) as {
        version?: string;
      };
      return pkg.version ?? UNKNOWN;
    }
    const parent = dirname(dir);
    if (parent === dir) return UNKNOWN;
    dir = parent;
  }
}

/** Commit corto: primero el de las variables de entorno y, si no hay, el del repositorio local. */
export function resolveCommit(
  env: NodeJS.ProcessEnv = process.env,
  git: () => string = () =>
    execSync('git rev-parse HEAD', {
      stdio: ['ignore', 'pipe', 'ignore'],
    }).toString(),
): string {
  const fromEnv = COMMIT_VARIABLES.map((name) => env[name]).find(Boolean);
  if (fromEnv) return fromEnv.trim().slice(0, 7);
  try {
    return git().trim().slice(0, 7) || UNKNOWN;
  } catch {
    return UNKNOWN;
  }
}

/** Se calcula una sola vez al arrancar. */
export function buildVersionInfo(
  env: NodeJS.ProcessEnv = process.env,
  now = new Date(),
): VersionInfo {
  return {
    version: readPackageVersion(),
    commit: resolveCommit(env),
    environment: env.NODE_ENV || 'development',
    startedAt: now.toISOString(),
  };
}
