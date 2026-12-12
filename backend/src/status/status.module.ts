import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { MetricsMiddleware } from './metrics.middleware';
import { MetricsService } from './metrics.service';
import { StatusController, VERSION_INFO } from './status.controller';
import { buildVersionInfo } from './version';

@Module({
  imports: [TerminusModule],
  controllers: [StatusController],
  providers: [
    MetricsService,
    { provide: VERSION_INFO, useFactory: () => buildVersionInfo() },
  ],
})
export class StatusModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(MetricsMiddleware).forRoutes('*path');
  }
}
