import { Controller, Get, Header, Inject } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  TypeOrmHealthIndicator,
} from '@nestjs/terminus';
import { MetricsService } from './metrics.service';
import { type VersionInfo } from './version';

export const VERSION_INFO = Symbol('VERSION_INFO');

/** Rutas para revisar que la app esté funcionando y qué versión corre. */
@Controller()
export class StatusController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly db: TypeOrmHealthIndicator,
    private readonly metrics: MetricsService,
    @Inject(VERSION_INFO) private readonly versionInfo: VersionInfo,
  ) {}

  /** GET /health: 200 si la app y la base de datos responden; 503 si algo falla. */
  @Get('health')
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.db.pingCheck('database', { timeout: 1500 }),
    ]);
  }

  /** GET /version: versión, commit y entorno que están corriendo. */
  @Get('version')
  version(): VersionInfo {
    return this.versionInfo;
  }

  /** GET /metrics: métricas en formato de texto de Prometheus. */
  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  renderMetrics(): string {
    return this.metrics.render();
  }
}
