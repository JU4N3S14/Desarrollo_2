import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { Role } from '../src/auth/role.enum';
import { authHeader } from './auth-helper';

/**
 * Prueba de punta a punta del inventario (RF-04) contra PostgreSQL real.
 * Usa nombres únicos y borra lo que crea, para no chocar con los datos semilla.
 */
describe('Inventario de habitaciones (e2e)', () => {
  let app: INestApplication<App>;
  const suffix = Date.now().toString().slice(-6);
  let roomTypeId: number;
  let roomId: number;
  let admin: { Authorization: string };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    admin = await authHeader(app, Role.ADMIN);
  });

  afterAll(async () => {
    if (roomId)
      await request(app.getHttpServer()).delete(`/rooms/${roomId}`).set(admin);
    if (roomTypeId)
      await request(app.getHttpServer())
        .delete(`/room-types/${roomTypeId}`)
        .set(admin);
    await app.close();
  });

  it('crea un tipo de habitación', async () => {
    const res = await request(app.getHttpServer())
      .post('/room-types')
      .set(admin)
      .send({ name: `E2E ${suffix}`, capacity: 2, pricePerNight: 150000 })
      .expect(201);
    roomTypeId = res.body.id;
  });

  it('crea una habitación disponible por defecto', async () => {
    const res = await request(app.getHttpServer())
      .post('/rooms')
      .set(admin)
      .send({ number: `E${suffix}`, floor: 9, roomTypeId })
      .expect(201);
    roomId = res.body.id;
    expect(res.body.status).toBe('available');
  });

  it('lista habitaciones sin filtros y con un solo filtro', async () => {
    const all = await request(app.getHttpServer()).get('/rooms').expect(200);
    expect(all.body).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: roomId })]),
    );
    await request(app.getHttpServer())
      .get('/rooms')
      .query({ status: 'available' })
      .expect(200);
  });

  it('rechaza un número de habitación repetido con 409', () =>
    request(app.getHttpServer())
      .post('/rooms')
      .set(admin)
      .send({ number: `E${suffix}`, floor: 9, roomTypeId })
      .expect(409));

  it('rechaza un estado inválido con 400', () =>
    request(app.getHttpServer())
      .patch(`/rooms/${roomId}/status`)
      .set(admin)
      .send({ status: 'destruida' })
      .expect(400));

  it('cambia el estado a mantenimiento y filtra por estado', async () => {
    await request(app.getHttpServer())
      .patch(`/rooms/${roomId}/status`)
      .set(admin)
      .send({ status: 'maintenance' })
      .expect(200);

    const res = await request(app.getHttpServer())
      .get('/rooms')
      .query({ status: 'maintenance', roomTypeId })
      .expect(200);
    expect(res.body).toEqual([
      expect.objectContaining({ id: roomId, status: 'maintenance' }),
    ]);
  });

  it('no deja borrar un tipo con habitaciones (409)', () =>
    request(app.getHttpServer())
      .delete(`/room-types/${roomTypeId}`)
      .set(admin)
      .expect(409));

  describe('permisos', () => {
    const writes = () =>
      [
        [
          'post',
          '/room-types',
          { name: `E2E No ${suffix}`, capacity: 1, pricePerNight: 1 },
        ],
        ['patch', `/room-types/${roomTypeId}`, { capacity: 3 }],
        ['delete', `/room-types/${roomTypeId}`, undefined],
        ['post', '/rooms', { number: `N${suffix}`, floor: 9, roomTypeId }],
        ['patch', `/rooms/${roomId}`, { floor: 8 }],
        ['patch', `/rooms/${roomId}/status`, { status: 'cleaning' }],
        ['delete', `/rooms/${roomId}`, undefined],
      ] as const;

    it('sin sesión no se puede crear, editar ni borrar (401)', async () => {
      for (const [verb, url, body] of writes()) {
        await request(app.getHttpServer())[verb](url).send(body).expect(401);
      }
    });

    it('la recepción no puede crear, editar ni borrar (403)', async () => {
      const reception = await authHeader(app, Role.RECEPTIONIST);
      for (const [verb, url, body] of writes()) {
        const server = request(app.getHttpServer());
        await server[verb](url).set(reception).send(body).expect(403);
      }
    });

    it('consultar tipos y habitaciones sigue siendo público', async () => {
      await request(app.getHttpServer()).get('/room-types').expect(200);
      await request(app.getHttpServer()).get(`/rooms/${roomId}`).expect(200);
    });
  });
});
