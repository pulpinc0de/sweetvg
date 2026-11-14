import { MigrationInterface, QueryRunner } from 'typeorm';

export class AgregarSolicitudesDeCotizacion1794611449557 implements MigrationInterface {
  name = 'AgregarSolicitudesDeCotizacion1794611449557';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "solicitud_cotizacion" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "numeroSdc" SERIAL NOT NULL, "fechaEnvio" TIMESTAMP WITH TIME ZONE NOT NULL, "emailDestino" character varying(254) NOT NULL, "estado" character varying(20) NOT NULL, "fechaRespuesta" TIMESTAMP WITH TIME ZONE, "rutaPdf" character varying(500), "proveedorId" uuid NOT NULL, CONSTRAINT "UQ_ebe99cff5854935f2d2748be4ce" UNIQUE ("numeroSdc"), CONSTRAINT "PK_96d8c8a996a631aba4441569859" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "detalle_sdc" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "cantidadSolicitada" numeric(12,3) NOT NULL, "precioCotizado" numeric(12,2), "solicitudId" uuid NOT NULL, "insumoId" uuid NOT NULL, CONSTRAINT "CHK_2195c6b1b142facfe320e5fb9a" CHECK ("precioCotizado" IS NULL OR "precioCotizado" >= 0), CONSTRAINT "CHK_2c90679ec693ca9164a2e87e26" CHECK ("cantidadSolicitada" > 0), CONSTRAINT "PK_19e4b701d15af2fbf6a63476e9e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "cotizacionAutomaticaActiva" boolean NOT NULL DEFAULT true`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitud_cotizacion" ADD CONSTRAINT "FK_7c132793fe8effe0d92a07bb581" FOREIGN KEY ("proveedorId") REFERENCES "proveedor"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_sdc" ADD CONSTRAINT "FK_81434e2e74dc3041f6ea1a7a327" FOREIGN KEY ("solicitudId") REFERENCES "solicitud_cotizacion"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_sdc" ADD CONSTRAINT "FK_9e11f88b412440865ad33136c74" FOREIGN KEY ("insumoId") REFERENCES "insumo"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "detalle_sdc" DROP CONSTRAINT "FK_9e11f88b412440865ad33136c74"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_sdc" DROP CONSTRAINT "FK_81434e2e74dc3041f6ea1a7a327"`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitud_cotizacion" DROP CONSTRAINT "FK_7c132793fe8effe0d92a07bb581"`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "cotizacionAutomaticaActiva"`,
    );
    await queryRunner.query(`DROP TABLE "detalle_sdc"`);
    await queryRunner.query(`DROP TABLE "solicitud_cotizacion"`);
  }
}
