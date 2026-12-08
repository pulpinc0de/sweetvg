import { MigrationInterface, QueryRunner } from 'typeorm';

export class PermitirHistorialSinCosto1794603022279 implements MigrationInterface {
  name = 'PermitirHistorialSinCosto1794603022279';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "historial_precio_producto" ALTER COLUMN "costoTotal" DROP NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "historial_precio_producto" ALTER COLUMN "costoTotal" SET NOT NULL`,
    );
  }
}
