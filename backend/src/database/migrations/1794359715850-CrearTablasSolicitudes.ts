import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearTablasSolicitudes1794359715850 implements MigrationInterface {
  name = 'CrearTablasSolicitudes1794359715850';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "item_solicitud" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "cantidad" integer NOT NULL, "precioUnitarioVigente" numeric(12,2) NOT NULL, "solicitudId" uuid NOT NULL, "productoId" uuid NOT NULL, "modalidadId" uuid NOT NULL, CONSTRAINT "UQ_6bf67e9c86e50c33eeb742e1d51" UNIQUE ("solicitudId", "productoId"), CONSTRAINT "CHK_ec6391d9feab829d801d2eb51c" CHECK ("cantidad" > 0), CONSTRAINT "PK_e6eff16828e3e32a96797cbd421" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "solicitud_pedido_online" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "numeroSolicitud" SERIAL NOT NULL, "fechaSolicitud" TIMESTAMP WITH TIME ZONE NOT NULL, "tipoPedido" character varying(30) NOT NULL, "cubierta" character varying(20), "tematica" text, "dedicatoria" character varying(150), "fechaRetiroSolicitada" TIMESTAMP WITH TIME ZONE NOT NULL, "imagenesReferencia" text array NOT NULL DEFAULT '{}', "estado" character varying(20) NOT NULL DEFAULT 'Pendiente', "fechaLimiteRespuesta" TIMESTAMP WITH TIME ZONE NOT NULL, "fechaProcesamiento" TIMESTAMP WITH TIME ZONE, "motivoRechazo" character varying(100), "mensajeRechazo" text, "clienteId" uuid NOT NULL, "procesadaPorId" uuid, "solicitudOriginalId" uuid, CONSTRAINT "UQ_5f653f5df7b715937a242b323e3" UNIQUE ("numeroSolicitud"), CONSTRAINT "REL_af7ef819a0b3c2f4f607e7e22f" UNIQUE ("solicitudOriginalId"), CONSTRAINT "PK_d2f2c9495672bcde4ac61065f49" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_solicitud_cliente_estado" ON "solicitud_pedido_online"  ("clienteId", "estado") `,
    );
    await queryRunner.query(
      `CREATE TABLE "piso_torta" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "numeroPiso" smallint NOT NULL, "forma" character varying(20) NOT NULL, "formaPersonalizada" character varying(60), "tamano" character varying(50) NOT NULL, "pesoKg" numeric(5,2) NOT NULL, "sabor" character varying(20) NOT NULL, "saborPersonalizado" character varying(80), "relleno" character varying(30) NOT NULL, "rellenoPersonalizado" character varying(80), "solicitudId" uuid, CONSTRAINT "UQ_e5fdf18eb06164fa91513d569fc" UNIQUE ("solicitudId", "numeroPiso"), CONSTRAINT "CHK_d7d9a4fbee14ca8b204f2d0026" CHECK ("pesoKg" >= 1), CONSTRAINT "CHK_6b54f8abadc6a03c4e762ce2b5" CHECK ("numeroPiso" BETWEEN 1 AND 5), CONSTRAINT "PK_bd95c32755817e8f897ab7c4308" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_solicitud" ADD CONSTRAINT "FK_d2d4ac737255c8916e893757003" FOREIGN KEY ("solicitudId") REFERENCES "solicitud_pedido_online"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_solicitud" ADD CONSTRAINT "FK_3526fb135980ffa4694e76f5d5a" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_solicitud" ADD CONSTRAINT "FK_fed7fc17826422edf2f48be1ac9" FOREIGN KEY ("modalidadId") REFERENCES "modalidad_producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitud_pedido_online" ADD CONSTRAINT "FK_1da6fc82df8fb58fef589b35817" FOREIGN KEY ("clienteId") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitud_pedido_online" ADD CONSTRAINT "FK_5cadad00c427fc26569f22bcded" FOREIGN KEY ("procesadaPorId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitud_pedido_online" ADD CONSTRAINT "FK_af7ef819a0b3c2f4f607e7e22fb" FOREIGN KEY ("solicitudOriginalId") REFERENCES "solicitud_pedido_online"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ADD CONSTRAINT "FK_993fe01658a48c4df46cb934e5a" FOREIGN KEY ("solicitudId") REFERENCES "solicitud_pedido_online"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "piso_torta" DROP CONSTRAINT "FK_993fe01658a48c4df46cb934e5a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitud_pedido_online" DROP CONSTRAINT "FK_af7ef819a0b3c2f4f607e7e22fb"`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitud_pedido_online" DROP CONSTRAINT "FK_5cadad00c427fc26569f22bcded"`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitud_pedido_online" DROP CONSTRAINT "FK_1da6fc82df8fb58fef589b35817"`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_solicitud" DROP CONSTRAINT "FK_fed7fc17826422edf2f48be1ac9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_solicitud" DROP CONSTRAINT "FK_3526fb135980ffa4694e76f5d5a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_solicitud" DROP CONSTRAINT "FK_d2d4ac737255c8916e893757003"`,
    );
    await queryRunner.query(`DROP TABLE "piso_torta"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_solicitud_cliente_estado"`,
    );
    await queryRunner.query(`DROP TABLE "solicitud_pedido_online"`);
    await queryRunner.query(`DROP TABLE "item_solicitud"`);
  }
}
