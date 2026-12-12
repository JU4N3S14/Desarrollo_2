import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { Role } from '../src/auth/role.enum';
import { authHeader } from './auth-helper';

describe('Reservas y concurrencia (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const suffix = Date.now().toString().slice(-6);
  let roomTypeId: number;
  let roomId: number;
  const reservationIds: number[] = [];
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

    dataSource = app.get(DataSource);
    admin = await authHeader(app, Role.ADMIN);
  });

  afterAll(async () => {
    try {
      // Eliminar las reservas de prueba antes de eliminar la habitación.
      if (roomId) {
        await dataSource.query('DELETE FROM reservations WHERE room_id = $1', [
          roomId,
        ]);
      }

      // Eliminar la habitación de prueba.
      if (roomId) {
        await request(app.getHttpServer())
          .delete(`/rooms/${roomId}`)
          .set(admin)
          .expect(204);
      }

      // Eliminar el tipo de habitación de prueba.
      if (roomTypeId) {
        await request(app.getHttpServer())
          .delete(`/room-types/${roomTypeId}`)
          .set(admin)
          .expect(204);
      }
    } finally {
      await app.close();
    }
  });

  it('solo permite una de dos reservas simultáneas para la misma habitación', async () => {
    // 1. Crear un tipo de habitación exclusivo para esta prueba.
    const typeResponse = await request(app.getHttpServer())
      .post('/room-types')
      .set(admin)
      .send({
        name: `E2E Reservas ${suffix}`,
        capacity: 2,
        pricePerNight: 150000,
      })
      .expect(201);

    roomTypeId = typeResponse.body.id;

    // 2. Crear una habitación exclusiva para esta prueba.
    const roomResponse = await request(app.getHttpServer())
      .post('/rooms')
      .set(admin)
      .send({
        number: `E${suffix}`,
        floor: 9,
        roomTypeId,
      })
      .expect(201);

    roomId = roomResponse.body.id;

    // 3. Preparar dos solicitudes para la misma habitación y fechas.
    const createReservation = (index: number) =>
      request(app.getHttpServer())
        .post('/reservations')
        .send({
          roomId,
          checkIn: '2099-01-10',
          checkOut: '2099-01-13',
          guests: 2,
          guestName: `Prueba concurrencia ${index}`,
          guestEmail: `concurrencia-${suffix}-${index}@example.com`,
        });

    // 4. Enviar ambas solicitudes simultáneamente.
    const responses = await Promise.all([
      createReservation(1),
      createReservation(2),
    ]);

    // Guardar las reservas creadas para poder limpiar sus registros.
    for (const response of responses) {
      if (response.status === 201) {
        reservationIds.push(response.body.id);
      }
    }

    // 5. Debe existir exactamente una respuesta exitosa y un conflicto.
    const statuses = responses
      .map((response) => response.status)
      .sort((a, b) => a - b);

    expect(statuses).toEqual([201, 409]);

    // 6. Comprobar directamente en PostgreSQL que solo hay una
    // reserva activa para esa habitación y ese rango.
    const rows: { count: number }[] = await dataSource.query(
      `
        SELECT COUNT(*)::int AS count
        FROM reservations
        WHERE room_id = $1
          AND check_in = $2
          AND check_out = $3
          AND status IN ('pending', 'confirmed', 'in_progress')
      `,
      [roomId, '2099-01-10', '2099-01-13'],
    );

    expect(rows[0].count).toBe(1);
    expect(reservationIds).toHaveLength(1);
  });
});
