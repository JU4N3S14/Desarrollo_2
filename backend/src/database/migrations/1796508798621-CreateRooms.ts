import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateRooms1796508798621 implements MigrationInterface {
    name = 'CreateRooms1796508798621'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."room_status" AS ENUM('available', 'occupied', 'cleaning', 'maintenance')`);
        await queryRunner.query(`CREATE TABLE "rooms" ("id" SERIAL NOT NULL, "number" character varying(10) NOT NULL, "floor" integer NOT NULL, "status" "public"."room_status" NOT NULL DEFAULT 'available', "room_type_id" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_82a975f8999493b4cf1fbd9f880" UNIQUE ("number"), CONSTRAINT "PK_0368a2d7c215f2d0458a54933f2" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "rooms" ADD CONSTRAINT "FK_8a380bdc519b8701daf0ec62da0" FOREIGN KEY ("room_type_id") REFERENCES "room_types"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "rooms" DROP CONSTRAINT "FK_8a380bdc519b8701daf0ec62da0"`);
        await queryRunner.query(`DROP TABLE "rooms"`);
        await queryRunner.query(`DROP TYPE "public"."room_status"`);
    }

}
