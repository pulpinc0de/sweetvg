import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearTablasPedidos1794368911814 implements MigrationInterface {
  name = 'CrearTablasPedidos1794368911814';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "estado_pedido" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(30) NOT NULL, "descripcion" character varying(200) NOT NULL, CONSTRAINT "UQ_94048f70d377eb9f8ecc54e0150" UNIQUE ("nombre"), CONSTRAINT "PK_322a39d3ad3ad13b3f3213e0f65" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "orden_de_produccion" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fechaCreacion" TIMESTAMP WITH TIME ZONE NOT NULL, "fechaInicioSugerida" date NOT NULL, "tiempoEstimadoDias" integer NOT NULL, "ajusteManual" integer NOT NULL DEFAULT '0', "estado" character varying(30) NOT NULL DEFAULT 'Pendiente', "pedidoId" uuid NOT NULL, CONSTRAINT "REL_0547fea2be4f11828acde04f61" UNIQUE ("pedidoId"), CONSTRAINT "CHK_55be27016b4995be628959c439" CHECK ("tiempoEstimadoDias" > 0), CONSTRAINT "PK_d5fc1c477b3df2970ad77bc1be5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "detalle_pedido" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "cantidad" integer NOT NULL, "precioUnitario" numeric(12,2) NOT NULL, "pedidoId" uuid NOT NULL, "productoId" uuid NOT NULL, "modalidadId" uuid NOT NULL, CONSTRAINT "UQ_de1f4e4f953e9560a06c10b08f8" UNIQUE ("pedidoId", "productoId"), CONSTRAINT "CHK_f44930ca8d49d9d80e5be3a595" CHECK ("cantidad" > 0), CONSTRAINT "PK_123bec7ab52f5db0a11766f87c0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "estimacion_costo_torta" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "costoDiseno" numeric(12,2) NOT NULL DEFAULT '0', "descripcionInsumosEspeciales" character varying(300), "montoInsumosEspeciales" numeric(12,2) NOT NULL DEFAULT '0', "horasManoObra" numeric(5,2) NOT NULL, "valorHoraAplicado" numeric(12,2) NOT NULL, "fechaHora" TIMESTAMP WITH TIME ZONE NOT NULL, "pedidoId" uuid NOT NULL, "usuarioId" uuid NOT NULL, CONSTRAINT "REL_94828342249bdac7baf8ebbb41" UNIQUE ("pedidoId"), CONSTRAINT "CHK_fec683b5831700ce1758a28b85" CHECK ("horasManoObra" > 0), CONSTRAINT "CHK_b843715eab5a1e61280e045180" CHECK ("costoDiseno" >= 0 AND "montoInsumosEspeciales" >= 0), CONSTRAINT "PK_9d5bc2a701955ab2a77e1c60db7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "pedido" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "numeroPedido" SERIAL NOT NULL, "fechaPedido" TIMESTAMP WITH TIME ZONE NOT NULL, "fechaEntregaComprometida" TIMESTAMP WITH TIME ZONE NOT NULL, "canalOrigen" character varying(20) NOT NULL, "tipoPedido" character varying(30) NOT NULL, "cubierta" character varying(20), "tematica" text, "dedicatoria" character varying(150), "notasProduccion" text, "imagenesReferencia" text array NOT NULL DEFAULT '{}', "montoTotal" numeric(12,2) NOT NULL, "porcentajeSena" numeric(5,2) NOT NULL, "montoSena" numeric(12,2) NOT NULL, "fechaLimiteSena" TIMESTAMP WITH TIME ZONE, "fechaAcreditacionSena" TIMESTAMP WITH TIME ZONE, "notaParaCliente" character varying(500), "motivoCancelacion" character varying(200), "clienteId" uuid NOT NULL, "estadoId" uuid NOT NULL, "solicitudId" uuid, CONSTRAINT "UQ_397fa7066ed1181aae03dd96f70" UNIQUE ("numeroPedido"), CONSTRAINT "REL_a393683b47ae24fa0b464c4991" UNIQUE ("solicitudId"), CONSTRAINT "CHK_fa3ee4b52eff9f8271a03494be" CHECK ("montoSena" > 0 AND "montoSena" <= "montoTotal"), CONSTRAINT "CHK_d5d9fd1496bd963e3b11c531a7" CHECK ("montoTotal" > 0), CONSTRAINT "PK_af8d8b3d07fae559c37f56b3f43" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_pedido_cliente_estado" ON "pedido"  ("clienteId", "estadoId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "cambio_estado_pedido" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fechaHora" TIMESTAMP WITH TIME ZONE NOT NULL, "pedidoId" uuid NOT NULL, "estadoId" uuid NOT NULL, "usuarioId" uuid, CONSTRAINT "PK_821e5b434c076a4d1e303826f63" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cambio_estado_pedido" ON "cambio_estado_pedido"  ("pedidoId", "fechaHora") `,
    );
    await queryRunner.query(`ALTER TABLE "pago" ADD "pedidoId" uuid`);
    await queryRunner.query(`ALTER TABLE "piso_torta" ADD "pedidoId" uuid`);
    await queryRunner.query(
      `ALTER TABLE "pago" ADD CONSTRAINT "CHK_9c8cb4663a24a47ae794e52213" CHECK (("ventaId" IS NULL) <> ("pedidoId" IS NULL))`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ADD CONSTRAINT "CHK_b8a76b930b550cd1619a98b9d6" CHECK (("solicitudId" IS NULL) <> ("pedidoId" IS NULL))`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ADD CONSTRAINT "UQ_2e0260d1b167d07dad90adc15e0" UNIQUE ("pedidoId", "numeroPiso")`,
    );
    await queryRunner.query(
      `ALTER TABLE "pago" ADD CONSTRAINT "FK_87c37ba48c90c423476b6faa4bb" FOREIGN KEY ("pedidoId") REFERENCES "pedido"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ADD CONSTRAINT "FK_5128d661219b4c168ab129aa73c" FOREIGN KEY ("pedidoId") REFERENCES "pedido"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "orden_de_produccion" ADD CONSTRAINT "FK_0547fea2be4f11828acde04f614" FOREIGN KEY ("pedidoId") REFERENCES "pedido"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_pedido" ADD CONSTRAINT "FK_4d39e79d693b68f9f35cf4238e1" FOREIGN KEY ("pedidoId") REFERENCES "pedido"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_pedido" ADD CONSTRAINT "FK_aa6bb17cb0e47d62ace803293eb" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_pedido" ADD CONSTRAINT "FK_76e41a5138fb4a44c44c6aed269" FOREIGN KEY ("modalidadId") REFERENCES "modalidad_producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ADD CONSTRAINT "FK_94828342249bdac7baf8ebbb418" FOREIGN KEY ("pedidoId") REFERENCES "pedido"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" ADD CONSTRAINT "FK_b4c9af4d3576f5354141a2787f2" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedido" ADD CONSTRAINT "FK_2730a0c3947641edf256551f10c" FOREIGN KEY ("clienteId") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedido" ADD CONSTRAINT "FK_568815a66f9bc50179a02782240" FOREIGN KEY ("estadoId") REFERENCES "estado_pedido"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedido" ADD CONSTRAINT "FK_a393683b47ae24fa0b464c4991d" FOREIGN KEY ("solicitudId") REFERENCES "solicitud_pedido_online"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cambio_estado_pedido" ADD CONSTRAINT "FK_ac821daac07933dc190290021dd" FOREIGN KEY ("pedidoId") REFERENCES "pedido"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cambio_estado_pedido" ADD CONSTRAINT "FK_a8f0df32ae1603ae294f6d173b7" FOREIGN KEY ("estadoId") REFERENCES "estado_pedido"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cambio_estado_pedido" ADD CONSTRAINT "FK_1b070a32bea2d61d7dbb3f9d03c" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cambio_estado_pedido" DROP CONSTRAINT "FK_1b070a32bea2d61d7dbb3f9d03c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cambio_estado_pedido" DROP CONSTRAINT "FK_a8f0df32ae1603ae294f6d173b7"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cambio_estado_pedido" DROP CONSTRAINT "FK_ac821daac07933dc190290021dd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedido" DROP CONSTRAINT "FK_a393683b47ae24fa0b464c4991d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedido" DROP CONSTRAINT "FK_568815a66f9bc50179a02782240"`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedido" DROP CONSTRAINT "FK_2730a0c3947641edf256551f10c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" DROP CONSTRAINT "FK_b4c9af4d3576f5354141a2787f2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estimacion_costo_torta" DROP CONSTRAINT "FK_94828342249bdac7baf8ebbb418"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_pedido" DROP CONSTRAINT "FK_76e41a5138fb4a44c44c6aed269"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_pedido" DROP CONSTRAINT "FK_aa6bb17cb0e47d62ace803293eb"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_pedido" DROP CONSTRAINT "FK_4d39e79d693b68f9f35cf4238e1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orden_de_produccion" DROP CONSTRAINT "FK_0547fea2be4f11828acde04f614"`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" DROP CONSTRAINT "FK_5128d661219b4c168ab129aa73c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "pago" DROP CONSTRAINT "FK_87c37ba48c90c423476b6faa4bb"`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" DROP CONSTRAINT "UQ_2e0260d1b167d07dad90adc15e0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" DROP CONSTRAINT "CHK_b8a76b930b550cd1619a98b9d6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "pago" DROP CONSTRAINT "CHK_9c8cb4663a24a47ae794e52213"`,
    );
    await queryRunner.query(`ALTER TABLE "piso_torta" DROP COLUMN "pedidoId"`);
    await queryRunner.query(`ALTER TABLE "pago" DROP COLUMN "pedidoId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_cambio_estado_pedido"`);
    await queryRunner.query(`DROP TABLE "cambio_estado_pedido"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_pedido_cliente_estado"`);
    await queryRunner.query(`DROP TABLE "pedido"`);
    await queryRunner.query(`DROP TABLE "estimacion_costo_torta"`);
    await queryRunner.query(`DROP TABLE "detalle_pedido"`);
    await queryRunner.query(`DROP TABLE "orden_de_produccion"`);
    await queryRunner.query(`DROP TABLE "estado_pedido"`);
  }
}
