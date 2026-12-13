import { HealthCheckService, TypeOrmHealthIndicator } from '@nestjs/terminus';
import { MetricsService } from './metrics.service';
import { StatusController } from './status.controller';

describe('StatusController', () => {
  const health = { check: jest.fn() };
  const db = { pingCheck: jest.fn() };
  const metrics = { render: jest.fn().mockReturnValue('metricas') };
  const info = {
    version: '1.0.0',
    commit: 'abc1234',
    environment: 'test',
    startedAt: '2026-12-11T15:00:00.000Z',
  };
  const controller = new StatusController(
    health as unknown as HealthCheckService,
    db as unknown as TypeOrmHealthIndicator,
    metrics as unknown as MetricsService,
    info,
  );

  it('health revisa la conexión con la base de datos', async () => {
    health.check.mockImplementation(async (checks: (() => unknown)[]) => {
      await Promise.all(checks.map((c) => c()));
      return { status: 'ok' };
    });
    await expect(controller.check()).resolves.toEqual({ status: 'ok' });
    expect(db.pingCheck).toHaveBeenCalledWith('database', { timeout: 1500 });
  });

  it('version devuelve la información de arranque', () => {
    expect(controller.version()).toBe(info);
  });

  it('metrics devuelve el texto de Prometheus', () => {
    expect(controller.renderMetrics()).toBe('metricas');
  });
});
