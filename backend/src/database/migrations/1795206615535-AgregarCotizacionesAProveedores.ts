import { MigrationInterface, QueryRunner } from "typeorm";

export class AgregarCotizacionesAProveedores1795206615535 implements MigrationInterface {
    name = 'AgregarCotizacionesAProveedores1795206615535'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "ronda_cotizacion" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "numero" SERIAL NOT NULL, "fechaCreacion" TIMESTAMP WITH TIME ZONE NOT NULL, "fechaCierre" TIMESTAMP WITH TIME ZONE, "estado" character varying(20) NOT NULL, CONSTRAINT "UQ_287d9a37128f619f0d61e67caae" UNIQUE ("numero"), CONSTRAINT "PK_20f8c82f4c06b1a0df4d050ca80" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "insumo_proveedor" ("insumoId" uuid NOT NULL, "proveedorId" uuid NOT NULL, CONSTRAINT "PK_8ba6434d884bc4c59637d7a17d3" PRIMARY KEY ("insumoId", "proveedorId"))`);
        await queryRunner.query(`CREATE INDEX "IDX_f3a4871602f0f9b350ad8981df" ON "insumo_proveedor"  ("insumoId") `);
        await queryRunner.query(`CREATE INDEX "IDX_8fc5a02b3665b3e02895588b78" ON "insumo_proveedor"  ("proveedorId") `);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" ADD "tokenAcceso" character varying(64)`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" ADD CONSTRAINT "UQ_103940abcefcd8abeef64e37b71" UNIQUE ("tokenAcceso")`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" ADD "fechaVencimiento" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" ADD "fechaRespuesta" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" ADD "fechaEncargo" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" ADD "calificacionDespacho" character varying(10)`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" ADD "calificacionPrecio" character varying(10)`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" ADD "calificacionCalidad" character varying(10)`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" ADD "fechaCalificacion" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" ADD "rondaId" uuid`);
        await queryRunner.query(`ALTER TABLE "detalle_sdc" ADD "precioUnitarioCotizado" numeric(12,2)`);
        await queryRunner.query(`ALTER TABLE "detalle_sdc" ADD "cantidadOfrecida" numeric(12,3)`);
        await queryRunner.query(`ALTER TABLE "detalle_sdc" ADD "cantidadEncargada" numeric(12,3)`);
        await queryRunner.query(`ALTER TABLE "configuracion_sistema" ADD "horasValidezCotizacion" integer NOT NULL DEFAULT '48'`);
        await queryRunner.query(`ALTER TABLE "configuracion_sistema" ADD "encargoAutomaticoActivo" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "detalle_sdc" ADD CONSTRAINT "CHK_6f67aed14694eb6416e076a52c" CHECK ("cantidadOfrecida" IS NULL OR "cantidadOfrecida" >= 0)`);
        await queryRunner.query(`ALTER TABLE "detalle_sdc" ADD CONSTRAINT "CHK_cd106685480eadadecf945019a" CHECK ("precioUnitarioCotizado" IS NULL OR "precioUnitarioCotizado" > 0)`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" ADD CONSTRAINT "FK_85eb693234f66823bab74629cdc" FOREIGN KEY ("rondaId") REFERENCES "ronda_cotizacion"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "insumo_proveedor" ADD CONSTRAINT "FK_f3a4871602f0f9b350ad8981df4" FOREIGN KEY ("insumoId") REFERENCES "insumo"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "insumo_proveedor" ADD CONSTRAINT "FK_8fc5a02b3665b3e02895588b789" FOREIGN KEY ("proveedorId") REFERENCES "proveedor"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
        // El proveedor principal de cada insumo pasa a ser el primero de su lista de proveedores.
        // La columna vieja no se toca: se quita en la migración final, con respaldo previo.
        await queryRunner.query(`INSERT INTO "insumo_proveedor" ("insumoId", "proveedorId") SELECT "id", "proveedorPrincipalId" FROM "insumo" WHERE "proveedorPrincipalId" IS NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "insumo_proveedor" DROP CONSTRAINT "FK_8fc5a02b3665b3e02895588b789"`);
        await queryRunner.query(`ALTER TABLE "insumo_proveedor" DROP CONSTRAINT "FK_f3a4871602f0f9b350ad8981df4"`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" DROP CONSTRAINT "FK_85eb693234f66823bab74629cdc"`);
        await queryRunner.query(`ALTER TABLE "detalle_sdc" DROP CONSTRAINT "CHK_cd106685480eadadecf945019a"`);
        await queryRunner.query(`ALTER TABLE "detalle_sdc" DROP CONSTRAINT "CHK_6f67aed14694eb6416e076a52c"`);
        await queryRunner.query(`ALTER TABLE "configuracion_sistema" DROP COLUMN "encargoAutomaticoActivo"`);
        await queryRunner.query(`ALTER TABLE "configuracion_sistema" DROP COLUMN "horasValidezCotizacion"`);
        await queryRunner.query(`ALTER TABLE "detalle_sdc" DROP COLUMN "cantidadEncargada"`);
        await queryRunner.query(`ALTER TABLE "detalle_sdc" DROP COLUMN "cantidadOfrecida"`);
        await queryRunner.query(`ALTER TABLE "detalle_sdc" DROP COLUMN "precioUnitarioCotizado"`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" DROP COLUMN "rondaId"`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" DROP COLUMN "fechaCalificacion"`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" DROP COLUMN "calificacionCalidad"`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" DROP COLUMN "calificacionPrecio"`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" DROP COLUMN "calificacionDespacho"`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" DROP COLUMN "fechaEncargo"`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" DROP COLUMN "fechaRespuesta"`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" DROP COLUMN "fechaVencimiento"`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" DROP CONSTRAINT "UQ_103940abcefcd8abeef64e37b71"`);
        await queryRunner.query(`ALTER TABLE "solicitud_cotizacion" DROP COLUMN "tokenAcceso"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_8fc5a02b3665b3e02895588b78"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f3a4871602f0f9b350ad8981df"`);
        await queryRunner.query(`DROP TABLE "insumo_proveedor"`);
        await queryRunner.query(`DROP TABLE "ronda_cotizacion"`);
    }

}
