import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSupplyItemsAndRoomStock1797298950739 implements MigrationInterface {
    name = 'CreateSupplyItemsAndRoomStock1797298950739'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."supply_category" AS ENUM('minibar', 'linen', 'kit')`);
        await queryRunner.query(`CREATE TABLE "supply_items" ("id" SERIAL NOT NULL, "name" character varying(80) NOT NULL, "category" "public"."supply_category" NOT NULL, "unit_price" numeric(10,2), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_deff72060185359265c5cbd828d" UNIQUE ("name"), CONSTRAINT "PK_b2fb72ee1259b3531157e60bdc8" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "room_stock" ("id" SERIAL NOT NULL, "room_id" integer NOT NULL, "item_id" integer NOT NULL, "quantity" integer NOT NULL DEFAULT '0', "min_quantity" integer NOT NULL DEFAULT '0', "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_586424395d275175e60654f7a91" UNIQUE ("room_id", "item_id"), CONSTRAINT "CHK_room_stock_min_quantity" CHECK ("min_quantity" >= 0), CONSTRAINT "CHK_room_stock_quantity" CHECK ("quantity" >= 0), CONSTRAINT "PK_eb0e37fad632e8037ba2432ff5f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "room_stock" ADD CONSTRAINT "FK_a07c7a0f65295ca190b277ce39f" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "room_stock" ADD CONSTRAINT "FK_f53cad2f4872fc3df8cf0338c20" FOREIGN KEY ("item_id") REFERENCES "supply_items"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "room_stock" DROP CONSTRAINT "FK_f53cad2f4872fc3df8cf0338c20"`);
        await queryRunner.query(`ALTER TABLE "room_stock" DROP CONSTRAINT "FK_a07c7a0f65295ca190b277ce39f"`);
        await queryRunner.query(`DROP TABLE "room_stock"`);
        await queryRunner.query(`DROP TABLE "supply_items"`);
        await queryRunner.query(`DROP TYPE "public"."supply_category"`);
    }

}
