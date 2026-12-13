import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/**
 * Registra cada petición HTTP con su método, ruta, código y duración.
 * Los errores del servidor salen como "error" y los del cliente como "warn".
 */
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction): void {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      const status = res.statusCode;
      const path = req.originalUrl.split('?')[0];
      const message = `${req.method} ${path} ${status}`;
      const params = {
        method: req.method,
        path,
        status,
        durationMs: Math.round(durationMs * 10) / 10,
        ip: req.ip,
        userAgent: req.get('user-agent'),
      };

      if (status >= 500) this.logger.error(message, params);
      else if (status >= 400) this.logger.warn(message, params);
      else this.logger.log(message, params);
    });
    next();
  }
}
