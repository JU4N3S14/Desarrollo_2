import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

interface CatalogItemBody {
  name: string;
  capacity: number;
  pricePerNight: number;
  availableRooms: number;
  nights: number | null;
}

/** Catálogo (RF-01) contra PostgreSQL con los datos semilla cargados. */
describe('Catálogo (e2e)', () => {
  let app: INestApplication<App>;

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

  it('lista los tipos semilla ordenados por precio', async () => {
    const res = await request(app.getHttpServer()).get('/catalog').expect(200);
    const names = (res.body as CatalogItemBody[]).map((i) => i.name);
    expect(names).toEqual(
      expect.arrayContaining(['Sencilla', 'Doble', 'Suite']),
    );
    const prices = (res.body as CatalogItemBody[]).map((i) => i.pricePerNight);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('filtra por huéspedes', async () => {
    const res = await request(app.getHttpServer())
      .get('/catalog')
      .query({ guests: 3 })
      .expect(200);
    for (const item of res.body as CatalogItemBody[]) {
      expect(item.capacity).toBeGreaterThanOrEqual(3);
    }
  });

  it('calcula las noches cuando se envían fechas', async () => {
    const res = await request(app.getHttpServer())
      .get('/catalog')
      .query({ checkIn: '2099-01-10', checkOut: '2099-01-13' })
      .expect(200);
    expect((res.body as CatalogItemBody[])[0].nights).toBe(3);
  });

  it.each([
    [{ checkIn: '2099-01-13', checkOut: '2099-01-10' }],
    [{ checkIn: 'mañana' }],
    [{ guests: 0 }],
    [{ minPrice: 500000, maxPrice: 100 }],
  ])('responde 400 con filtros inválidos %o', (query) =>
    request(app.getHttpServer()).get('/catalog').query(query).expect(400),
  );
});
