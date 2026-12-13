import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { Role } from '../src/auth/role.enum';
import { DEFAULT_SEED_USERS } from '../src/auth/seed-users';
import { authHeader } from './auth-helper';

/** Inicio de sesión y roles contra PostgreSQL con los usuarios semilla. */
describe('Inicio de sesión y roles (e2e)', () => {
  let app: INestApplication<App>;
  const admin = DEFAULT_SEED_USERS.find((u) => u.role === Role.ADMIN)!;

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
  });

  afterAll(() => app.close());

  it('devuelve el token y el usuario sin la contraseña', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: admin.email.toUpperCase(), password: admin.password })
      .expect(200);
    expect(typeof res.body.accessToken).toBe('string');
    expect(res.body.user).toEqual({
      id: expect.any(Number),
      email: admin.email,
      name: admin.name,
      role: 'admin',
    });
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  it('responde 401 con una contraseña incorrecta', () =>
    request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: admin.email, password: 'incorrecta' })
      .expect(401));

  it('responde 400 si falta el correo', () =>
    request(app.getHttpServer())
      .post('/auth/login')
      .send({ password: 'x' })
      .expect(400));

  it('/auth/me devuelve el usuario de la sesión', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/me')
      .set(await authHeader(app, Role.RECEPTIONIST))
      .expect(200);
    expect(res.body.role).toBe('receptionist');
  });

  it('/auth/me responde 401 sin token o con un token falso', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', 'Bearer falso')
      .expect(401);
  });

  it('el calendario de ocupación es solo para el personal', async () => {
    await request(app.getHttpServer())
      .get('/availability/calendar')
      .expect(401);
    for (const role of [Role.ADMIN, Role.RECEPTIONIST]) {
      await request(app.getHttpServer())
        .get('/availability/calendar')
        .set(await authHeader(app, role))
        .expect(200);
    }
  });
});
