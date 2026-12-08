import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateReservations1796658064151 implements MigrationInterface {
    name = 'CreateReservations1796658064151'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."reservation_status" AS ENUM('pending', 'confirmed', 'in_progress', 'completed', 'cancelled')`);
        await queryRunner.query(`CREATE TABLE "reservations" ("id" SERIAL NOT NULL, "code" character varying(12) NOT NULL, "room_id" integer NOT NULL, "check_in" date NOT NULL, "check_out" date NOT NULL, "guests" integer NOT NULL, "guest_name" character varying(120) NOT NULL, "guest_email" character varying(160) NOT NULL, "status" "public"."reservation_status" NOT NULL DEFAULT 'confirmed', "total" integer NOT NULL, "cancellation_fee" integer NOT NULL DEFAULT '0', "cancelled_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_d77c7b1347dfcb58d07749e1464" UNIQUE ("code"), CONSTRAINT "PK_da95cef71b617ac35dc5bcda243" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_ed03cb65b45b25fe040cf65751" ON "reservations"  ("room_id", "check_in", "check_out") `);
        await queryRunner.query(`ALTER TABLE "reservations" ADD CONSTRAINT "FK_6aef3a04f7c96611e75d2db10fb" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "reservations" DROP CONSTRAINT "FK_6aef3a04f7c96611e75d2db10fb"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ed03cb65b45b25fe040cf65751"`);
        await queryRunner.query(`DROP TABLE "reservations"`);
        await queryRunner.query(`DROP TYPE "public"."reservation_status"`);
    }

}
