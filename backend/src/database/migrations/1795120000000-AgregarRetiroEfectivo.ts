import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Cuándo retiró de verdad el cliente su compra online (decisión del 19/11/2026). Lo completa el
 * sistema cuando el Empleado o el Administrador la marca como retirada; las compras retiradas
 * antes de este cambio quedan sin hora.
 */
export class AgregarRetiroEfectivo1795120000000 implements MigrationInterface {
  name = 'AgregarRetiroEfectivo1795120000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "venta" ADD "fechaHoraRetiroEfectivo" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "venta" DROP COLUMN "fechaHoraRetiroEfectivo"`,
    );
  }
}
