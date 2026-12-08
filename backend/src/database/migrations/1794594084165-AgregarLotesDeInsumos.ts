import { MigrationInterface, QueryRunner } from 'typeorm';

export class AgregarLotesDeInsumos1794594084165 implements MigrationInterface {
  name = 'AgregarLotesDeInsumos1794594084165';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "historial_precio_insumo" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "precioUnitario" numeric(12,2) NOT NULL, "fechaDesde" TIMESTAMP WITH TIME ZONE NOT NULL, "fechaHasta" TIMESTAMP WITH TIME ZONE, "origen" character varying(20) NOT NULL, "insumoId" uuid NOT NULL, "usuarioId" uuid, CONSTRAINT "CHK_b0e2ac0bd6ea3707abc2a51fe4" CHECK ("precioUnitario" > 0), CONSTRAINT "PK_5dd9162427b76c19a63ac181b1b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "lote_insumo" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fechaIngreso" TIMESTAMP WITH TIME ZONE NOT NULL, "fechaVencimiento" date, "cantidadInicial" numeric(12,3) NOT NULL, "cantidadRestante" numeric(12,3) NOT NULL, "precioUnitarioCompra" numeric(12,2) NOT NULL, "estado" character varying(20) NOT NULL, "insumoId" uuid NOT NULL, "proveedorId" uuid, CONSTRAINT "CHK_d4ca91f59640b75ee199df968e" CHECK ("precioUnitarioCompra" > 0), CONSTRAINT "CHK_a66d841658ef553a7de30048a5" CHECK ("cantidadRestante" >= 0 AND "cantidadRestante" <= "cantidadInicial"), CONSTRAINT "CHK_8dd68dcdff26db4438e7cc38cc" CHECK ("cantidadInicial" > 0), CONSTRAINT "PK_d9bf15ed66dd224f0e8b1f69c0d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "movimiento_insumo" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "tipoMovimiento" character varying(30) NOT NULL, "cantidad" numeric(12,3) NOT NULL, "fechaHora" TIMESTAMP WITH TIME ZONE NOT NULL, "motivo" character varying(200), "loteId" uuid NOT NULL, "usuarioId" uuid NOT NULL, CONSTRAINT "CHK_cf6c120023a2a2abccf54e3933" CHECK ("cantidad" > 0), CONSTRAINT "PK_dfbb6f5d1958ed45fff6731b5fc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "historial_precio_insumo" ADD CONSTRAINT "FK_753d354087ceda2ab466d8760a3" FOREIGN KEY ("insumoId") REFERENCES "insumo"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "historial_precio_insumo" ADD CONSTRAINT "FK_cf9ee547a1f8f806c7958bce883" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lote_insumo" ADD CONSTRAINT "FK_9689c18c90381b6f7210129b3dd" FOREIGN KEY ("insumoId") REFERENCES "insumo"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lote_insumo" ADD CONSTRAINT "FK_74d6442906ecf4cc9e2ed081644" FOREIGN KEY ("proveedorId") REFERENCES "proveedor"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "movimiento_insumo" ADD CONSTRAINT "FK_635f5259782c233c566d0946145" FOREIGN KEY ("loteId") REFERENCES "lote_insumo"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "movimiento_insumo" ADD CONSTRAINT "FK_263f8a70f45cd4cc5973107ae1b" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "movimiento_insumo" DROP CONSTRAINT "FK_263f8a70f45cd4cc5973107ae1b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "movimiento_insumo" DROP CONSTRAINT "FK_635f5259782c233c566d0946145"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lote_insumo" DROP CONSTRAINT "FK_74d6442906ecf4cc9e2ed081644"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lote_insumo" DROP CONSTRAINT "FK_9689c18c90381b6f7210129b3dd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "historial_precio_insumo" DROP CONSTRAINT "FK_cf9ee547a1f8f806c7958bce883"`,
    );
    await queryRunner.query(
      `ALTER TABLE "historial_precio_insumo" DROP CONSTRAINT "FK_753d354087ceda2ab466d8760a3"`,
    );
    await queryRunner.query(`DROP TABLE "movimiento_insumo"`);
    await queryRunner.query(`DROP TABLE "lote_insumo"`);
    await queryRunner.query(`DROP TABLE "historial_precio_insumo"`);
  }
}
