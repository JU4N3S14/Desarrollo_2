import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Datos semilla exigidos por RF-08: 3 tipos y 15 habitaciones.
 *
 * Es idempotente (ON CONFLICT DO NOTHING): si un tipo o número de habitación
 * ya existe, no se duplica ni se sobrescribe. Las imágenes son rutas servidas
 * por el frontend (frontend/public/images/rooms).
 */
const ROOM_TYPES = [
  {
    name: 'Sencilla',
    capacity: 1,
    price: 180000,
    amenities: ['Wi-Fi', 'TV', 'Baño privado', 'Escritorio'],
    image: '/images/rooms/sencilla.svg',
  },
  {
    name: 'Doble',
    capacity: 2,
    price: 260000,
    amenities: ['Wi-Fi', 'TV', 'Baño privado', 'Aire acondicionado', 'Minibar'],
    image: '/images/rooms/doble.svg',
  },
  {
    name: 'Suite',
    capacity: 4,
    price: 450000,
    amenities: [
      'Wi-Fi',
      'Smart TV',
      'Jacuzzi',
      'Aire acondicionado',
      'Minibar',
      'Vista al mar',
    ],
    image: '/images/rooms/suite.svg',
  },
];

/** 15 habitaciones: piso 1 sencillas, piso 2 dobles, piso 3 dobles y suites. */
const ROOMS: { number: string; floor: number; type: string }[] = [
  ...['101', '102', '103', '104', '105'].map((n) => ({
    number: n,
    floor: 1,
    type: 'Sencilla',
  })),
  ...['201', '202', '203', '204', '205'].map((n) => ({
    number: n,
    floor: 2,
    type: 'Doble',
  })),
  ...['301', '302'].map((n) => ({ number: n, floor: 3, type: 'Doble' })),
  ...['303', '304', '305'].map((n) => ({ number: n, floor: 3, type: 'Suite' })),
];

export class SeedRoomTypesAndRooms1796509000000 implements MigrationInterface {
  name = 'SeedRoomTypesAndRooms1796509000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const t of ROOM_TYPES) {
      await queryRunner.query(
        `INSERT INTO "room_types" ("name", "capacity", "price_per_night", "amenities", "images")
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT ("name") DO NOTHING`,
        [t.name, t.capacity, t.price, t.amenities, [t.image]],
      );
    }

    for (const r of ROOMS) {
      await queryRunner.query(
        `INSERT INTO "rooms" ("number", "floor", "room_type_id")
         SELECT $1, $2, "id" FROM "room_types" WHERE "name" = $3
         ON CONFLICT ("number") DO NOTHING`,
        [r.number, r.floor, r.type],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "rooms" WHERE "number" = ANY($1)`, [
      ROOMS.map((r) => r.number),
    ]);
    // Solo borra los tipos semilla que ya no tengan habitaciones.
    await queryRunner.query(
      `DELETE FROM "room_types" t
       WHERE t."name" = ANY($1)
         AND NOT EXISTS (SELECT 1 FROM "rooms" r WHERE r."room_type_id" = t."id")`,
      [ROOM_TYPES.map((t) => t.name)],
    );
  }
}
