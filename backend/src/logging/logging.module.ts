import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { RequestLoggerMiddleware } from './request-logger.middleware';

@Module({})
export class LoggingModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // En las pruebas no se registran las peticiones para no llenar la salida de Jest.
    if (process.env.NODE_ENV === 'test') return;
    consumer.apply(RequestLoggerMiddleware).forRoutes('*path');
  }
}
