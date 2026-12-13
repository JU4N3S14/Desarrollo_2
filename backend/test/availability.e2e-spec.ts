import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { Role } from '../src/auth/role.enum';
import { authHeader } from './auth-helper';

interface FreeRoomsBody {
  nights: number;
  rooms: { number: string; roomType: { capacity: number } }[];
}

interface CalendarBody {
  month: string;
  days: string[];
  rooms: { number: string; occupiedDays: string[] }[];
  summary: { date: string; occupied: number; total: number }[];
}

/** Disponibilidad (RF-02) contra PostgreSQL con los datos semilla cargados. */
describe('Disponibilidad (e2e)', () => {
  let app: INestApplication<App>;
  let staff: { Authorization: string };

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
    staff = await authHeader(app, Role.RECEPTIONIST);
  });

  afterAll(() => app.close());

  it('lista habitaciones libres para un rango futuro', async () => {
    const res = await request(app.getHttpServer())
      .get('/availability')
      .query({ checkIn: '2099-01-10', checkOut: '2099-01-13' })
      .expect(200);
    const body = res.body as FreeRoomsBody;
    expect(body.nights).toBe(3);
    expect(body.rooms.length).toBeGreaterThanOrEqual(15);
  });

  it('filtra por huéspedes', async () => {
    const res = await request(app.getHttpServer())
      .get('/availability')
      .query({ checkIn: '2099-01-10', checkOut: '2099-01-13', guests: 3 })
      .expect(200);
    for (const room of (res.body as FreeRoomsBody).rooms) {
      expect(room.roomType.capacity).toBeGreaterThanOrEqual(3);
    }
  });

  it('devuelve el calendario de un mes con todas las habitaciones', async () => {
    const res = await request(app.getHttpServer())
      .get('/availability/calendar')
      .set(staff)
      .query({ month: '2099-02' })
      .expect(200);
    const body = res.body as CalendarBody;
    expect(body.month).toBe('2099-02');
    expect(body.days).toHaveLength(28);
    expect(body.rooms.length).toBeGreaterThanOrEqual(15);
    expect(body.summary).toHaveLength(28);
  });

  it('el calendario sin mes usa el mes actual', () =>
    request(app.getHttpServer())
      .get('/availability/calendar')
      .set(staff)
      .expect(200));

  it.each([
    ['/availability', {}],
    ['/availability', { checkIn: '2099-01-10' }],
    ['/availability', { checkIn: '2099-01-13', checkOut: '2099-01-10' }],
    ['/availability', { checkIn: '2000-01-10', checkOut: '2000-01-12' }],
    ['/availability', { checkIn: 'mañana', checkOut: 'pasado' }],
    [
      '/availability',
      { checkIn: '2099-01-10', checkOut: '2099-01-12', guests: 0 },
    ],
    ['/availability/calendar', { month: '2099-13' }],
    ['/availability/calendar', { month: 'diciembre' }],
  ])('responde 400 con la consulta inválida %s %o', (url, query) =>
    request(app.getHttpServer()).get(url).set(staff).query(query).expect(400),
  );
});
