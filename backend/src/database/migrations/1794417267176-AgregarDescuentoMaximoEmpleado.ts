import { MigrationInterface, QueryRunner } from 'typeorm';

export class AgregarDescuentoMaximoEmpleado1794417267176 implements MigrationInterface {
  name = 'AgregarDescuentoMaximoEmpleado1794417267176';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "porcentajeDescuentoMaximoEmpleado" numeric(5,2) NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD CONSTRAINT "CHK_49610744c213cf01d7155dc8ed" CHECK ("porcentajeDescuentoMaximoEmpleado" BETWEEN 0 AND 100)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP CONSTRAINT "CHK_49610744c213cf01d7155dc8ed"`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "porcentajeDescuentoMaximoEmpleado"`,
    );
  }
}
