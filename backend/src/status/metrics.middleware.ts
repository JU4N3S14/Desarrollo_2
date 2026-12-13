import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { MetricsService } from './metrics.service';

/** Ruta que se registra cuando la petición no coincide con ninguna ruta de la API. */
export const UNMATCHED_ROUTE = 'sin_ruta';

/**
 * Mide cada petición. Usa el patrón de la ruta (p. ej. /rooms/:id) y no la URL
 * real, para que las métricas no crezcan con cada id distinto.
 */
@Injectable()
export class MetricsMiddleware implements NestMiddleware {
  constructor(private readonly metrics: MetricsService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      this.metrics.record(req.method, routeOf(req), res.statusCode, seconds);
    });
    next();
  }
}

export function routeOf(req: Pick<Request, 'baseUrl' | 'route'>): string {
  const path = (req.route as { path?: unknown } | undefined)?.path;
  return typeof path === 'string' ? `${req.baseUrl}${path}` : UNMATCHED_ROUTE;
}
