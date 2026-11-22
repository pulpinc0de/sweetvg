import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Correcciones del 22/11/2026 a las cotizaciones:
 * - La calificación de cada encargo pasa de Bajo, Medio o Alto a estrellas de 1 a 5. Las ya
 *   cargadas se convierten así: Bajo = 1, Medio = 3, Alto = 5.
 * - El encargo automático al proveedor que gana queda activo por defecto, también en la
 *   configuración actual (el Administrador lo puede apagar en Parámetros).
 */
export class CalificacionConEstrellasYEncargoAutomatico1795300000000 implements MigrationInterface {
  name = 'CalificacionConEstrellasYEncargoAutomatico1795300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const columna of COLUMNAS) {
      await queryRunner.query(
        `ALTER TABLE "solicitud_cotizacion" ALTER COLUMN "${columna}" TYPE smallint USING (CASE "${columna}" WHEN 'Bajo' THEN 1 WHEN 'Medio' THEN 3 WHEN 'Alto' THEN 5 END)`,
      );
      await queryRunner.query(
        `ALTER TABLE "solicitud_cotizacion" ADD CONSTRAINT "CHK_sdc_${columna}" CHECK ("${columna}" BETWEEN 1 AND 5)`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ALTER COLUMN "encargoAutomaticoActivo" SET DEFAULT true`,
    );
    await queryRunner.query(
      `UPDATE "configuracion_sistema" SET "encargoAutomaticoActivo" = true`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ALTER COLUMN "encargoAutomaticoActivo" SET DEFAULT false`,
    );
    for (const columna of COLUMNAS) {
      await queryRunner.query(
        `ALTER TABLE "solicitud_cotizacion" DROP CONSTRAINT "CHK_sdc_${columna}"`,
      );
      await queryRunner.query(
        `ALTER TABLE "solicitud_cotizacion" ALTER COLUMN "${columna}" TYPE character varying(10) USING (CASE WHEN "${columna}" <= 2 THEN 'Bajo' WHEN "${columna}" = 3 THEN 'Medio' WHEN "${columna}" >= 4 THEN 'Alto' END)`,
      );
    }
  }
}

const COLUMNAS = [
  'calificacionDespacho',
  'calificacionPrecio',
  'calificacionCalidad',
] as const;
