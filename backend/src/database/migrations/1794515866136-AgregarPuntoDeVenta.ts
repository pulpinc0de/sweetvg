import { MigrationInterface, QueryRunner } from 'typeorm';

export class AgregarPuntoDeVenta1794515866136 implements MigrationInterface {
  name = 'AgregarPuntoDeVenta1794515866136';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "cierre_caja" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fecha" date NOT NULL, "hora" TIME NOT NULL, "totalEfectivo" numeric(12,2) NOT NULL, "totalTransferencia" numeric(12,2) NOT NULL, "totalQR" numeric(12,2) NOT NULL, "totalDescuentos" numeric(12,2) NOT NULL, "totalGeneral" numeric(12,2) NOT NULL, "usuarioId" uuid NOT NULL, CONSTRAINT "UQ_f1600d7a1614699d2311d1f2f9d" UNIQUE ("fecha"), CONSTRAINT "CHK_1bf3a8bedd1a6a6f1a1aee4b0e" CHECK ("totalEfectivo" >= 0 AND "totalTransferencia" >= 0 AND "totalQR" >= 0 AND "totalDescuentos" >= 0 AND "totalGeneral" >= 0), CONSTRAINT "PK_a34eaf2bb6ed2efcc0c6ca16fbe" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" ADD "porcentajeDescuento" numeric(5,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" ADD "motivoDescuento" character varying(200)`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" ADD "operadorDescuentoId" uuid`,
    );
    await queryRunner.query(`ALTER TABLE "pago" ADD "cierreCajaId" uuid`);
    await queryRunner.query(
      `ALTER TABLE "venta" ADD CONSTRAINT "CHK_b605796010b0db46e06968c658" CHECK (("porcentajeDescuento" IS NULL) = ("operadorDescuentoId" IS NULL) AND ("porcentajeDescuento" IS NULL) = ("motivoDescuento" IS NULL))`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" ADD CONSTRAINT "CHK_1ed4bf661344a22a425b11231f" CHECK ("porcentajeDescuento" > 0 AND "porcentajeDescuento" < 100)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cierre_caja" ADD CONSTRAINT "FK_4daac3864b1a89452fe1f3738b6" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" ADD CONSTRAINT "FK_b7ccab0d71ce5016252633564fc" FOREIGN KEY ("operadorDescuentoId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pago" ADD CONSTRAINT "FK_13e6db9d4c0f9558e2d3717149a" FOREIGN KEY ("cierreCajaId") REFERENCES "cierre_caja"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "pago" DROP CONSTRAINT "FK_13e6db9d4c0f9558e2d3717149a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" DROP CONSTRAINT "FK_b7ccab0d71ce5016252633564fc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cierre_caja" DROP CONSTRAINT "FK_4daac3864b1a89452fe1f3738b6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" DROP CONSTRAINT "CHK_1ed4bf661344a22a425b11231f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" DROP CONSTRAINT "CHK_b605796010b0db46e06968c658"`,
    );
    await queryRunner.query(`ALTER TABLE "pago" DROP COLUMN "cierreCajaId"`);
    await queryRunner.query(
      `ALTER TABLE "venta" DROP COLUMN "operadorDescuentoId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" DROP COLUMN "motivoDescuento"`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" DROP COLUMN "porcentajeDescuento"`,
    );
    await queryRunner.query(`DROP TABLE "cierre_caja"`);
  }
}
