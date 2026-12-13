import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { Role } from '../src/auth/role.enum';
import { authHeader } from './auth-helper';

/** Panel del administrador contra PostgreSQL con los datos semilla. */
describe('Panel del administrador (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it('devuelve el resumen del hotel al administrador', async () => {
    const res = await request(app.getHttpServer())
      .get('/dashboard')
      .set(await authHeader(app, Role.ADMIN))
      .expect(200);

    expect(res.body.rooms.total).toBeGreaterThanOrEqual(15);
    expect(res.body.occupancy.days).toHaveLength(7);
    expect(res.body.occupancy.rate).toBeGreaterThanOrEqual(0);
    expect(res.body.occupancy.rate).toBeLessThanOrEqual(100);
    expect(typeof res.body.revenue.month).toBe('number');
    expect(typeof res.body.reservations.active).toBe('number');
    expect(Array.isArray(res.body.recent)).toBe(true);
  });

  it('no se muestra sin sesión ni a la recepción', async () => {
    await request(app.getHttpServer()).get('/dashboard').expect(401);
    await request(app.getHttpServer())
      .get('/dashboard')
      .set(await authHeader(app, Role.RECEPTIONIST))
      .expect(403);
  });
});
