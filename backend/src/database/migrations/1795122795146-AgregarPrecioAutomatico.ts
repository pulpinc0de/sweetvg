import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Precio automático de la torta (decisión del 19/11/2026, etapa 1). Solo agrega: el monto fijo y
 * las horas de trabajo por kilo de cada cubierta (en 0 hasta que el Administrador los cargue) y
 * el desglose aplicado en cada estimación. Los datos de las estimaciones anteriores no se tocan:
 * el diseño y los insumos especiales pasan a ser opcionales y el usuario también, porque las
 * nuevas las calcula el sistema.
 */
export class AgregarPrecioAutomatico1795122795146 implements MigrationInterface {
  name = 'AgregarPrecioAutomatico1795122795146';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" DROP CONSTRAINT "CHK_fec683b5831700ce1758a28b85"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" DROP CONSTRAINT "CHK_b843715eab5a1e61280e045180"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ADD "precioKiloCubiertaAplicado" numeric(12,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ADD "montoFijoCubiertaAplicado" numeric(12,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ADD "horasManoObraPorKiloAplicadas" numeric(5,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "montoFijoCubiertaCrema" numeric(12,2) NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "montoFijoCubiertaPastaAzucar" numeric(12,2) NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "horasManoObraPorKiloCrema" numeric(5,2) NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "horasManoObraPorKiloPastaAzucar" numeric(5,2) NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" DROP CONSTRAINT "FK_b4c9af4d3576f5354141a2787f2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ALTER COLUMN "costoDiseno" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ALTER COLUMN "costoDiseno" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ALTER COLUMN "montoInsumosEspeciales" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ALTER COLUMN "montoInsumosEspeciales" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ALTER COLUMN "usuarioId" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ADD CONSTRAINT "CHK_6393e221dea840f9a7e91881c9" CHECK ("horasManoObra" >= 0)`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ADD CONSTRAINT "CHK_eb4dd57e36f4d48924f48e99d1" CHECK (("costoDiseno" IS NULL OR "costoDiseno" >= 0) AND ("montoInsumosEspeciales" IS NULL OR "montoInsumosEspeciales" >= 0))`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ADD CONSTRAINT "FK_b4c9af4d3576f5354141a2787f2" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" DROP CONSTRAINT "FK_b4c9af4d3576f5354141a2787f2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" DROP CONSTRAINT "CHK_eb4dd57e36f4d48924f48e99d1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" DROP CONSTRAINT "CHK_6393e221dea840f9a7e91881c9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ALTER COLUMN "usuarioId" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ALTER COLUMN "montoInsumosEspeciales" SET DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ALTER COLUMN "montoInsumosEspeciales" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ALTER COLUMN "costoDiseno" SET DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ALTER COLUMN "costoDiseno" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ADD CONSTRAINT "FK_b4c9af4d3576f5354141a2787f2" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "horasManoObraPorKiloPastaAzucar"`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "horasManoObraPorKiloCrema"`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "montoFijoCubiertaPastaAzucar"`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "montoFijoCubiertaCrema"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" DROP COLUMN "horasManoObraPorKiloAplicadas"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" DROP COLUMN "montoFijoCubiertaAplicado"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" DROP COLUMN "precioKiloCubiertaAplicado"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ADD CONSTRAINT "CHK_b843715eab5a1e61280e045180" CHECK ((("costoDiseno" >= (0)::numeric) AND ("montoInsumosEspeciales" >= (0)::numeric)))`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ADD CONSTRAINT "CHK_fec683b5831700ce1758a28b85" CHECK (("horasManoObra" > (0)::numeric))`,
    );
  }
}
