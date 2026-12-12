import { EventEmitter } from 'node:events';
import type { NextFunction, Request, Response } from 'express';
import {
  MetricsMiddleware,
  routeOf,
  UNMATCHED_ROUTE,
} from './metrics.middleware';
import { MetricsService } from './metrics.service';

describe('MetricsService', () => {
  const memory = { rss: 1000, heapUsed: 500 } as NodeJS.MemoryUsage;

  it('sin peticiones muestra solo las métricas del proceso', () => {
    const text = new MetricsService().render(memory, 12.4);
    expect(text).toContain('process_uptime_seconds 12');
    expect(text).toContain('process_resident_memory_bytes 1000');
    expect(text).toContain('nodejs_heap_used_bytes 500');
    expect(text).not.toContain('http_requests_total{');
    expect(text.endsWith('\n')).toBe(true);
  });

  it('cuenta peticiones por método, ruta y código, y suma los tiempos', () => {
    const metrics = new MetricsService();
    metrics.record('GET', '/rooms/:id', 200, 0.01);
    metrics.record('GET', '/rooms/:id', 200, 0.03);
    metrics.record('GET', '/rooms/:id', 404, 0.005);
    metrics.record('POST', '/ruta "rara"', 201, 0.5);

    const text = metrics.render(memory, 1);
    expect(text).toContain(
      'http_requests_total{method="GET",route="/rooms/:id",status="200"} 2',
    );
    expect(text).toContain(
      'http_requests_total{method="GET",route="/rooms/:id",status="404"} 1',
    );
    expect(text).toContain(
      'http_request_duration_seconds_sum{method="GET",route="/rooms/:id"} 0.045000',
    );
    expect(text).toContain(
      'http_request_duration_seconds_count{method="GET",route="/rooms/:id"} 3',
    );
    expect(text).toContain('route="/ruta \\"rara\\""');
  });
});

describe('routeOf', () => {
  it('usa el patrón de la ruta', () => {
    expect(routeOf({ baseUrl: '', route: { path: '/rooms/:id' } })).toBe(
      '/rooms/:id',
    );
  });

  it('marca las peticiones que no coinciden con ninguna ruta', () => {
    expect(routeOf({ baseUrl: '', route: undefined })).toBe(UNMATCHED_ROUTE);
  });
});

describe('MetricsMiddleware', () => {
  it('registra la petición cuando termina la respuesta', () => {
    const metrics = { record: jest.fn() };
    const middleware = new MetricsMiddleware(
      metrics as unknown as MetricsService,
    );
    const req = { method: 'GET', baseUrl: '', route: { path: '/health' } };
    const res = Object.assign(new EventEmitter(), { statusCode: 200 });
    const next = jest.fn();

    middleware.use(
      req as unknown as Request,
      res as unknown as Response,
      next as NextFunction,
    );
    expect(next).toHaveBeenCalled();
    expect(metrics.record).not.toHaveBeenCalled();

    res.emit('finish');
    expect(metrics.record).toHaveBeenCalledWith(
      'GET',
      '/health',
      200,
      expect.any(Number),
    );
  });
});
