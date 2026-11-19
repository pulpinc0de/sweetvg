import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Anticipación máxima configurable para los pedidos personalizados (decisión del 19/11/2026), por
 * defecto 30 días. Las mínimas por defecto de la mesa dulce y de la torta con mesa dulce bajan a
 * 15 y 20 días, porque con 30 y 60 quedaban iguales o por encima de la máxima. Si el
 * Administrador ya las había cambiado, se respeta su valor, salvo que supere la máxima.
 */
export class AgregarAnticipacionMaxima1795110000000 implements MigrationInterface {
  name = 'AgregarAnticipacionMaxima1795110000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "anticipacionMaximaDias" integer NOT NULL DEFAULT '30'`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ALTER COLUMN "anticipacionMinimaMesaDulceDias" SET DEFAULT '15'`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ALTER COLUMN "anticipacionMinimaTortaMesaDulceDias" SET DEFAULT '20'`,
    );

    // Ajustar la configuración existente no es una acción de nadie: no se registra en la auditoría.
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DISABLE TRIGGER "auditar_configuracion_sistema"`,
    );
    await queryRunner.query(
      `UPDATE "configuracion_sistema" SET ` +
        `"anticipacionMinimaMesaDulceDias" = CASE WHEN "anticipacionMinimaMesaDulceDias" = 30 THEN 15 ELSE LEAST("anticipacionMinimaMesaDulceDias", "anticipacionMaximaDias") END, ` +
        `"anticipacionMinimaTortaMesaDulceDias" = CASE WHEN "anticipacionMinimaTortaMesaDulceDias" = 60 THEN 20 ELSE LEAST("anticipacionMinimaTortaMesaDulceDias", "anticipacionMaximaDias") END, ` +
        `"anticipacionMinimaTortaDias" = LEAST("anticipacionMinimaTortaDias", "anticipacionMaximaDias")`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ENABLE TRIGGER "auditar_configuracion_sistema"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ALTER COLUMN "anticipacionMinimaTortaMesaDulceDias" SET DEFAULT '60'`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ALTER COLUMN "anticipacionMinimaMesaDulceDias" SET DEFAULT '30'`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "anticipacionMaximaDias"`,
    );
  }
}
