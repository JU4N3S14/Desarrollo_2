import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/** Estado del sistema: /health, /version y /metrics. */
describe('Estado del sistema (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it('/health responde ok con la base de datos arriba', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.info.database.status).toBe('up');
  });

  it('/version dice la versión y el commit', async () => {
    const res = await request(app.getHttpServer()).get('/version').expect(200);
    expect(res.body.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(typeof res.body.commit).toBe('string');
    expect(Date.parse(res.body.startedAt)).not.toBeNaN();
  });

  it('/metrics cuenta las peticiones por patrón de ruta', async () => {
    await request(app.getHttpServer()).get('/rooms/999999').expect(404);
    await request(app.getHttpServer()).get('/no-existe').expect(404);

    const res = await request(app.getHttpServer())
      .get('/metrics')
      .expect(200)
      .expect('Content-Type', /text\/plain/);
    expect(res.text).toContain('process_uptime_seconds');
    expect(res.text).toMatch(
      /http_requests_total\{method="GET",route="\/rooms\/:id",status="404"\} 1/,
    );
    expect(res.text).toMatch(
      /http_requests_total\{method="GET",route="sin_ruta",status="404"\} 1/,
    );
    expect(res.text).toMatch(
      /http_requests_total\{method="GET",route="\/health",status="200"\} \d+/,
    );
  });
});
