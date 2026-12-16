import { MigrationInterface, QueryRunner } from "typeorm";

export class AddReservationCheckTimestamps1797378173925 implements MigrationInterface {
    name = 'AddReservationCheckTimestamps1797378173925'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "reservations" ADD "checked_in_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "reservations" ADD "checked_out_at" TIMESTAMP WITH TIME ZONE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "reservations" DROP COLUMN "checked_out_at"`);
        await queryRunner.query(`ALTER TABLE "reservations" DROP COLUMN "checked_in_at"`);
    }

}
