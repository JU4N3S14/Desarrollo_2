import { MigrationInterface, QueryRunner } from 'typeorm';
import { hashPassword } from '../../auth/password';
import { DEFAULT_SEED_USERS } from '../../auth/seed-users';

export class CreateUsers1796700000000 implements MigrationInterface {
  name = 'CreateUsers1796700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."user_role" AS ENUM('admin', 'receptionist')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" SERIAL NOT NULL, "email" character varying(160) NOT NULL, "name" character varying(120) NOT NULL, "password_hash" character varying(200) NOT NULL, "role" "public"."user_role" NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );

    // Usuarios iniciales; las contraseñas se pueden cambiar con variables de entorno.
    for (const user of DEFAULT_SEED_USERS) {
      await queryRunner.query(
        `INSERT INTO "users" ("email", "name", "password_hash", "role")
         VALUES ($1, $2, $3, $4)
         ON CONFLICT ("email") DO NOTHING`,
        [user.email, user.name, hashPassword(user.password), user.role],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."user_role"`);
  }
}
