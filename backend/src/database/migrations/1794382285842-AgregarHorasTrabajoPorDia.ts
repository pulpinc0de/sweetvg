import { MigrationInterface, QueryRunner } from 'typeorm';

export class AgregarHorasTrabajoPorDia1794382285842 implements MigrationInterface {
  name = 'AgregarHorasTrabajoPorDia1794382285842';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "horasTrabajoPorDia" integer NOT NULL DEFAULT '8'`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD CONSTRAINT "CHK_3f91dd682afba63467919fa6e1" CHECK ("horasTrabajoPorDia" BETWEEN 1 AND 24)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP CONSTRAINT "CHK_3f91dd682afba63467919fa6e1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "horasTrabajoPorDia"`,
    );
  }
}
