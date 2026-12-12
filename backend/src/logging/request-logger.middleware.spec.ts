import { Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { LoggingModule } from './logging.module';
import { RequestLoggerMiddleware } from './request-logger.middleware';

describe('RequestLoggerMiddleware', () => {
  const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
  const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();

  beforeEach(() => jest.clearAllMocks());
  afterAll(() => jest.restoreAllMocks());

  function request(status: number) {
    const req = {
      method: 'GET',
      originalUrl: '/rooms/7?x=1',
      ip: '127.0.0.1',
      get: () => 'jest',
    };
    const res = Object.assign(new EventEmitter(), { statusCode: status });
    const next = jest.fn();
    new RequestLoggerMiddleware().use(
      req as unknown as Request,
      res as unknown as Response,
      next,
    );
    expect(next).toHaveBeenCalled();
    res.emit('finish');
  }

  it('registra la petición sin los parámetros de la URL', () => {
    request(200);
    expect(log).toHaveBeenCalledWith(
      'GET /rooms/7 200',
      expect.objectContaining({
        method: 'GET',
        path: '/rooms/7',
        status: 200,
        durationMs: expect.any(Number),
        ip: '127.0.0.1',
        userAgent: 'jest',
      }),
    );
  });

  it('usa warn para errores del cliente y error para los del servidor', () => {
    request(404);
    request(500);
    expect(warn).toHaveBeenCalledWith('GET /rooms/7 404', expect.any(Object));
    expect(error).toHaveBeenCalledWith('GET /rooms/7 500', expect.any(Object));
    expect(log).not.toHaveBeenCalled();
  });
});

describe('LoggingModule', () => {
  const env = process.env.NODE_ENV;
  afterEach(() => (process.env.NODE_ENV = env));

  it('aplica el middleware a todas las rutas fuera de las pruebas', () => {
    const forRoutes = jest.fn();
    const consumer = { apply: jest.fn(() => ({ forRoutes })) };

    process.env.NODE_ENV = 'test';
    new LoggingModule().configure(consumer as never);
    expect(consumer.apply).not.toHaveBeenCalled();

    process.env.NODE_ENV = 'production';
    new LoggingModule().configure(consumer as never);
    expect(consumer.apply).toHaveBeenCalledWith(RequestLoggerMiddleware);
    expect(forRoutes).toHaveBeenCalledWith('*path');
  });
});
