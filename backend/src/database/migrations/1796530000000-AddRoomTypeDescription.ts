import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Agrega una descripción corta (opcional) a los tipos de habitación y la
 * llena para los tipos semilla. La columna admite NULL, así que la versión
 * anterior del backend sigue funcionando con esta base de datos.
 */
const DESCRIPTIONS: Record<string, string> = {
  Sencilla:
    'Acogedora y luminosa, con cama doble, escritorio y baño privado. Ideal para viajes de trabajo o escapadas en solitario.',
  Doble:
    'Dos camas, sala de estar y balcón con vista al Caribe. Pensada para compartir con amigos o en pareja.',
  Suite:
    'Amplia y elegante, con cocineta, sala, jacuzzi junto al ventanal y vista panorámica a la bahía.',
};

export class AddRoomTypeDescription1796530000000 implements MigrationInterface {
  name = 'AddRoomTypeDescription1796530000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "room_types" ADD "description" text`);
    for (const [name, description] of Object.entries(DESCRIPTIONS)) {
      await queryRunner.query(
        `UPDATE "room_types" SET "description" = $1
         WHERE "name" = $2 AND "description" IS NULL`,
        [description, name],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "room_types" DROP COLUMN "description"`,
    );
  }
}
