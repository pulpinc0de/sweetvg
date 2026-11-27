import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Corrección de MI-03 (25/11/2026): la campaña de reactivación manda un cupón personal.
 * - Nueva tabla regla_cupon: el porcentaje principal y el de prueba de cada grupo de clientes, con
 *   los valores por defecto para la campaña que ya existe.
 * - campana_reactivacion: desde cuántas compras un cliente es frecuente y cuántos días antes del
 *   vencimiento se le recuerda el cupón.
 * - cliente_campana: el grupo del cliente (reemplaza a tipoMensaje, que sale del grupo) y el cupón.
 *   A los contactos que ya existen se les calcula el grupo con las compras que tenían al recibir
 *   el correo; no tienen cupón.
 * - venta: lo que se descontó con el cupón.
 * Solo agrega datos, salvo tipoMensaje, que se puede reconstruir desde el grupo (ver down).
 */
export class AgregarCuponDeReactivacion1795648125692 implements MigrationInterface {
    name = 'AgregarCuponDeReactivacion1795648125692'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "regla_cupon" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "segmento" character varying(15) NOT NULL, "porcentajePrincipal" numeric(5,2) NOT NULL, "porcentajePrueba" numeric(5,2) NOT NULL, "campanaId" uuid NOT NULL, CONSTRAINT "CHK_2f080e68ea4808688b8910bf47" CHECK ("porcentajePrueba" BETWEEN 1 AND 50), CONSTRAINT "CHK_3f0944377013d32b1385828696" CHECK ("porcentajePrincipal" BETWEEN 1 AND 50), CONSTRAINT "PK_326824d70179b5c1eb4c3caf75d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_43631adba6636cad5ac707dfdc" ON "regla_cupon"  ("campanaId", "segmento") `);
        await queryRunner.query(`ALTER TABLE "venta" ADD "montoDescuentoCupon" numeric(12,2)`);
        await queryRunner.query(`ALTER TABLE "campana_reactivacion" ADD "comprasClienteFrecuente" integer NOT NULL DEFAULT '3'`);
        await queryRunner.query(`ALTER TABLE "campana_reactivacion" ADD "diasRecordatorioCupon" integer NOT NULL DEFAULT '5'`);

        // El grupo de los contactos que ya existen: los que nunca habían comprado siguen en ese
        // grupo; los demás, frecuentes u ocasionales según las compras que tenían al contactarlos
        // (las mismas que cuenta el sistema: ventas válidas y pedidos con la seña acreditada).
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD "segmento" character varying(15)`);
        await queryRunner.query(`
            UPDATE "cliente_campana" cc SET "segmento" = CASE
                WHEN cc."tipoMensaje" = 'SinCompras' THEN 'SinCompras'
                WHEN (
                    (SELECT COUNT(*) FROM "venta" v
                      WHERE v."clienteId" = cc."clienteId" AND v."fechaHora" < cc."fechaContacto"
                        AND ((v."canalOrigen" = 'Presencial' AND v."estado" = 'Activa')
                          OR (v."canalOrigen" = 'Online' AND v."estado" IN ('PagadoPendienteDeRetiro', 'Retirada'))))
                    + (SELECT COUNT(*) FROM "pedido" p
                      WHERE p."clienteId" = cc."clienteId" AND p."fechaAcreditacionSena" < cc."fechaContacto")
                ) >= 3 THEN 'Frecuente'
                ELSE 'Ocasional'
            END`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ALTER COLUMN "segmento" SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP COLUMN "tipoMensaje"`);

        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD "codigoCupon" character varying(12)`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD CONSTRAINT "UQ_0c24a3c1afa81bd2f75f7fcbd60" UNIQUE ("codigoCupon")`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD "porcentajeCupon" numeric(5,2)`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD "fechaVencimientoCodigo" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD "fechaRecordatorio" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD "categoriaCuponId" uuid`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD "ventaCuponId" uuid`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD CONSTRAINT "UQ_1d5cc41679444e6348a4ef811dd" UNIQUE ("ventaCuponId")`);
        await queryRunner.query(`ALTER TABLE "venta" ADD CONSTRAINT "CHK_2924273147c43a743c71547857" CHECK ("montoDescuentoCupon" IS NULL OR "porcentajeDescuento" IS NULL)`);
        await queryRunner.query(`ALTER TABLE "venta" ADD CONSTRAINT "CHK_985f092ea58637df319d280386" CHECK ("montoDescuentoCupon" > 0)`);
        await queryRunner.query(`ALTER TABLE "campana_reactivacion" ADD CONSTRAINT "CHK_4279dbb47292495879ef919fe7" CHECK ("diasRecordatorioCupon" >= 1 AND "diasRecordatorioCupon" < "diasSeguimiento")`);
        await queryRunner.query(`ALTER TABLE "campana_reactivacion" ADD CONSTRAINT "CHK_b9ad1308813e59dbe3c6a339aa" CHECK ("comprasClienteFrecuente" >= 2)`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD CONSTRAINT "CHK_7db99667fefd9ce6e59ebfe350" CHECK ("ventaCuponId" IS NULL OR "codigoCupon" IS NOT NULL)`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD CONSTRAINT "CHK_62696162aa25b6267d48b70b53" CHECK ("porcentajeCupon" BETWEEN 1 AND 50)`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD CONSTRAINT "CHK_6c76973241a986a2f8a6c7f1c4" CHECK (("codigoCupon" IS NULL) = ("porcentajeCupon" IS NULL) AND ("codigoCupon" IS NULL) = ("fechaVencimientoCodigo" IS NULL))`);
        await queryRunner.query(`ALTER TABLE "regla_cupon" ADD CONSTRAINT "FK_1887c4b95953d07eba707f8c95a" FOREIGN KEY ("campanaId") REFERENCES "campana_reactivacion"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD CONSTRAINT "FK_ec9b46bea2ffd989bbf6b44fb87" FOREIGN KEY ("categoriaCuponId") REFERENCES "categoria_producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD CONSTRAINT "FK_1d5cc41679444e6348a4ef811dd" FOREIGN KEY ("ventaCuponId") REFERENCES "venta"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);

        // Los porcentajes con los que arranca la campaña que ya existe (los mismos que usa el seed).
        await queryRunner.query(`
            INSERT INTO "regla_cupon" ("campanaId", "segmento", "porcentajePrincipal", "porcentajePrueba")
            SELECT c."id", r."segmento", r."principal", r."prueba"
              FROM "campana_reactivacion" c
              CROSS JOIN (VALUES ('SinCompras', 10, 15), ('Ocasional', 10, 15), ('Frecuente', 15, 20))
                AS r("segmento", "principal", "prueba")`);

        // Como el resto de la configuración, los cambios de los porcentajes quedan en la auditoría.
        await queryRunner.query(
            `CREATE TRIGGER "auditar_regla_cupon" AFTER INSERT OR UPDATE OR DELETE ON "regla_cupon" ` +
                `FOR EACH ROW EXECUTE FUNCTION sweetvg_auditar_cambios('ReglaCupon', '', '')`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TRIGGER IF EXISTS "auditar_regla_cupon" ON "regla_cupon"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP CONSTRAINT "FK_1d5cc41679444e6348a4ef811dd"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP CONSTRAINT "FK_ec9b46bea2ffd989bbf6b44fb87"`);
        await queryRunner.query(`ALTER TABLE "regla_cupon" DROP CONSTRAINT "FK_1887c4b95953d07eba707f8c95a"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP CONSTRAINT "CHK_6c76973241a986a2f8a6c7f1c4"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP CONSTRAINT "CHK_62696162aa25b6267d48b70b53"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP CONSTRAINT "CHK_7db99667fefd9ce6e59ebfe350"`);
        await queryRunner.query(`ALTER TABLE "campana_reactivacion" DROP CONSTRAINT "CHK_b9ad1308813e59dbe3c6a339aa"`);
        await queryRunner.query(`ALTER TABLE "campana_reactivacion" DROP CONSTRAINT "CHK_4279dbb47292495879ef919fe7"`);
        await queryRunner.query(`ALTER TABLE "venta" DROP CONSTRAINT "CHK_985f092ea58637df319d280386"`);
        await queryRunner.query(`ALTER TABLE "venta" DROP CONSTRAINT "CHK_2924273147c43a743c71547857"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP CONSTRAINT "UQ_1d5cc41679444e6348a4ef811dd"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP COLUMN "ventaCuponId"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP COLUMN "categoriaCuponId"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP COLUMN "fechaRecordatorio"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP COLUMN "fechaVencimientoCodigo"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP COLUMN "porcentajeCupon"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP CONSTRAINT "UQ_0c24a3c1afa81bd2f75f7fcbd60"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP COLUMN "codigoCupon"`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ADD "tipoMensaje" character varying(15)`);
        await queryRunner.query(`UPDATE "cliente_campana" SET "tipoMensaje" = CASE WHEN "segmento" = 'SinCompras' THEN 'SinCompras' ELSE 'Inactivo' END`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" ALTER COLUMN "tipoMensaje" SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE "cliente_campana" DROP COLUMN "segmento"`);
        await queryRunner.query(`ALTER TABLE "campana_reactivacion" DROP COLUMN "diasRecordatorioCupon"`);
        await queryRunner.query(`ALTER TABLE "campana_reactivacion" DROP COLUMN "comprasClienteFrecuente"`);
        await queryRunner.query(`ALTER TABLE "venta" DROP COLUMN "montoDescuentoCupon"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_43631adba6636cad5ac707dfdc"`);
        await queryRunner.query(`DROP TABLE "regla_cupon"`);
    }

}
