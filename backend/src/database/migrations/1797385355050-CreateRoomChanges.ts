import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateRoomChanges1797385355050 implements MigrationInterface {
    name = 'CreateRoomChanges1797385355050'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "room_changes" ("id" SERIAL NOT NULL, "reservation_id" integer NOT NULL, "from_room_id" integer NOT NULL, "to_room_id" integer NOT NULL, "changed_by_id" integer NOT NULL, "reason" character varying(200) NOT NULL, "effective_date" date NOT NULL, "price_difference" integer NOT NULL, "changed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_bd1c6f4fabb77266cc1242e06c7" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_4554c9f8ff9e871fbb527457bf" ON "room_changes"  ("reservation_id") `);
        await queryRunner.query(`ALTER TABLE "room_changes" ADD CONSTRAINT "FK_4554c9f8ff9e871fbb527457bf9" FOREIGN KEY ("reservation_id") REFERENCES "reservations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "room_changes" ADD CONSTRAINT "FK_60cada6603ccb2131793c6dd880" FOREIGN KEY ("from_room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "room_changes" ADD CONSTRAINT "FK_816e187d694968399f6d9fc9ab7" FOREIGN KEY ("to_room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "room_changes" ADD CONSTRAINT "FK_efac15338b3d7cf8cc2b790cf7e" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "room_changes" DROP CONSTRAINT "FK_efac15338b3d7cf8cc2b790cf7e"`);
        await queryRunner.query(`ALTER TABLE "room_changes" DROP CONSTRAINT "FK_816e187d694968399f6d9fc9ab7"`);
        await queryRunner.query(`ALTER TABLE "room_changes" DROP CONSTRAINT "FK_60cada6603ccb2131793c6dd880"`);
        await queryRunner.query(`ALTER TABLE "room_changes" DROP CONSTRAINT "FK_4554c9f8ff9e871fbb527457bf9"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_4554c9f8ff9e871fbb527457bf"`);
        await queryRunner.query(`DROP TABLE "room_changes"`);
    }

}
