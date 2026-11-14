import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Plazos de cancelación configurables (decisión del 14/11/2026). Cada pedido guarda el plazo
 * vigente al crearse; a los pedidos existentes se les carga el plazo fijo que regía hasta ahora:
 * 24 horas (solo torta), 4 días (solo mesa dulce) y 7 días (torta con mesa dulce).
 */
export class AgregarPlazosDeCancelacion1794681564536 implements MigrationInterface {
  name = 'AgregarPlazosDeCancelacion1794681564536';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "plazoCancelacionTortaHoras" integer NOT NULL DEFAULT '24'`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "plazoCancelacionMesaDulceDias" integer NOT NULL DEFAULT '4'`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "plazoCancelacionTortaMesaDulceDias" integer NOT NULL DEFAULT '7'`,
    );

    await queryRunner.query(
      `ALTER TABLE "pedido" ADD "plazoCancelacionHoras" integer`,
    );
    // Cargar el dato nuevo no es una acción de nadie: no se registra en la auditoría.
    await queryRunner.query(
      `ALTER TABLE "pedido" DISABLE TRIGGER "auditar_pedido"`,
    );
    await queryRunner.query(
      `UPDATE "pedido" SET "plazoCancelacionHoras" = CASE "tipoPedido" ` +
        `WHEN 'Torta' THEN 24 WHEN 'MesaDulce' THEN 96 ELSE 168 END`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedido" ENABLE TRIGGER "auditar_pedido"`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedido" ALTER COLUMN "plazoCancelacionHoras" SET NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "pedido" DROP COLUMN "plazoCancelacionHoras"`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "plazoCancelacionTortaMesaDulceDias"`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "plazoCancelacionMesaDulceDias"`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "plazoCancelacionTortaHoras"`,
    );
  }
}
