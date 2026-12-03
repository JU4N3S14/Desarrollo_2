import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateRoomTypes1796323248814 implements MigrationInterface {
    name = 'CreateRoomTypes1796323248814'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "room_types" ("id" SERIAL NOT NULL, "name" character varying(80) NOT NULL, "capacity" integer NOT NULL, "price_per_night" numeric(10,2) NOT NULL, "amenities" text array NOT NULL DEFAULT '{}', "images" text array NOT NULL DEFAULT '{}', CONSTRAINT "UQ_20180102ff8f034e54c5812f695" UNIQUE ("name"), CONSTRAINT "PK_b6e1d0a9b67d4b9fbff9c35ab69" PRIMARY KEY ("id"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "room_types"`);
    }

}
