import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateMinibarConsumptions1797307706668 implements MigrationInterface {
    name = 'CreateMinibarConsumptions1797307706668'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "minibar_consumptions" ("id" SERIAL NOT NULL, "reservation_id" integer NOT NULL, "room_id" integer NOT NULL, "item_id" integer NOT NULL, "quantity" integer NOT NULL, "unit_price" integer NOT NULL, "consumed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_minibar_consumptions_quantity" CHECK ("quantity" > 0), CONSTRAINT "PK_3d2cad6c951985189afe7abe282" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_7fc3eea2dfbf4b762183c3266f" ON "minibar_consumptions"  ("reservation_id") `);
        await queryRunner.query(`ALTER TABLE "minibar_consumptions" ADD CONSTRAINT "FK_7fc3eea2dfbf4b762183c3266f0" FOREIGN KEY ("reservation_id") REFERENCES "reservations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "minibar_consumptions" ADD CONSTRAINT "FK_9851a99945f905d7c3eee9fae0c" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "minibar_consumptions" ADD CONSTRAINT "FK_585f2093b063f1cfdd4dd458a97" FOREIGN KEY ("item_id") REFERENCES "supply_items"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "minibar_consumptions" DROP CONSTRAINT "FK_585f2093b063f1cfdd4dd458a97"`);
        await queryRunner.query(`ALTER TABLE "minibar_consumptions" DROP CONSTRAINT "FK_9851a99945f905d7c3eee9fae0c"`);
        await queryRunner.query(`ALTER TABLE "minibar_consumptions" DROP CONSTRAINT "FK_7fc3eea2dfbf4b762183c3266f0"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_7fc3eea2dfbf4b762183c3266f"`);
        await queryRunner.query(`DROP TABLE "minibar_consumptions"`);
    }

}
