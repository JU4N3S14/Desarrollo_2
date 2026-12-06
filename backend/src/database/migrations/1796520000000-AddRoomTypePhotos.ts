import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Reemplaza las ilustraciones de los tipos semilla por 3 fotos cada uno
 * (servidas por el frontend en /images/rooms) y agrega la cocineta a la Suite.
 *
 * Solo toca los tipos que todavía tienen la ilustración original, para no
 * pisar imágenes que un administrador ya haya cambiado. Solo actualiza
 * datos (no cambia el esquema), así que es compatible hacia atrás.
 */
const PHOTOS: { name: string; previous: string; slug: string }[] = [
  {
    name: 'Sencilla',
    previous: '/images/rooms/sencilla.svg',
    slug: 'sencilla',
  },
  { name: 'Doble', previous: '/images/rooms/doble.svg', slug: 'doble' },
  { name: 'Suite', previous: '/images/rooms/suite.svg', slug: 'suite' },
];

const photos = (slug: string) =>
  [1, 2, 3].map((n) => `/images/rooms/${slug}-${n}.webp`);

export class AddRoomTypePhotos1796520000000 implements MigrationInterface {
  name = 'AddRoomTypePhotos1796520000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const { name, previous, slug } of PHOTOS) {
      await queryRunner.query(
        `UPDATE "room_types" SET "images" = $1
         WHERE "name" = $2 AND "images" = ARRAY[$3]::text[]`,
        [photos(slug), name, previous],
      );
    }
    await queryRunner.query(
      `UPDATE "room_types" SET "amenities" = array_append("amenities", 'Cocineta')
       WHERE "name" = 'Suite' AND NOT ('Cocineta' = ANY("amenities"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "room_types" SET "amenities" = array_remove("amenities", 'Cocineta')
       WHERE "name" = 'Suite'`,
    );
    for (const { name, previous, slug } of PHOTOS) {
      await queryRunner.query(
        `UPDATE "room_types" SET "images" = ARRAY[$1]::text[]
         WHERE "name" = $2 AND "images" = $3`,
        [previous, name, photos(slug)],
      );
    }
  }
}
