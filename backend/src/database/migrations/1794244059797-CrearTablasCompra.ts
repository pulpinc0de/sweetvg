import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearTablasCompra1794244059797 implements MigrationInterface {
  name = 'CrearTablasCompra1794244059797';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "medio_pago" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(60) NOT NULL, "descripcion" character varying(255), CONSTRAINT "UQ_1f999e6b4ce4771a85215fe9c5a" UNIQUE ("nombre"), CONSTRAINT "PK_166a4689f941f040154b7018f58" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "detalle_venta" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "cantidad" integer NOT NULL, "precioUnitario" numeric(12,2) NOT NULL, "ventaId" uuid NOT NULL, "productoId" uuid NOT NULL, "modalidadId" uuid NOT NULL, CONSTRAINT "CHK_f7737ec881483e92cd38828b6e" CHECK ("cantidad" > 0), CONSTRAINT "PK_15e83370f604ee4b71e7299514e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "venta" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "numeroVenta" SERIAL NOT NULL, "fechaHora" TIMESTAMP WITH TIME ZONE NOT NULL, "montoTotal" numeric(12,2) NOT NULL, "canalOrigen" character varying(20) NOT NULL, "estado" character varying(30) NOT NULL, "fechaHoraRetiro" TIMESTAMP WITH TIME ZONE, "clienteId" uuid, "empleadoId" uuid, "carritoId" uuid, CONSTRAINT "UQ_0645a40ff70ac15ce5a88a331d0" UNIQUE ("numeroVenta"), CONSTRAINT "REL_ede4705a0248375cbeb7eb6a63" UNIQUE ("carritoId"), CONSTRAINT "CHK_816ce5f41cd908649d323e87e8" CHECK ("montoTotal" > 0), CONSTRAINT "PK_8bb53d01fe72521d5cfb1f149d4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "pago" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "monto" numeric(12,2) NOT NULL, "fechaHora" TIMESTAMP WITH TIME ZONE NOT NULL, "tipo" character varying(20) NOT NULL, "estado" character varying(30) NOT NULL, "comprobante" character varying(255), "idOperacionExterno" character varying(100), "montoRecibido" numeric(12,2), "medioPagoId" uuid NOT NULL, "ventaId" uuid, CONSTRAINT "UQ_5d54e57bddc50fda5a46cf01ff3" UNIQUE ("idOperacionExterno"), CONSTRAINT "REL_369d3eb021645c86e525168355" UNIQUE ("ventaId"), CONSTRAINT "CHK_c8762b23aebbad39da8d5bed65" CHECK ("monto" > 0), CONSTRAINT "PK_6be14be998d5e41f10e58c0e651" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "configuracion_sistema" ("id" integer NOT NULL DEFAULT '1', "capacidadMaxSemanal" integer NOT NULL DEFAULT '10', "porcentajeAlertaCapacidad" numeric(5,2) NOT NULL DEFAULT '80', "anticipacionMinimaTortaDias" integer NOT NULL DEFAULT '4', "anticipacionMinimaMesaDulceDias" integer NOT NULL DEFAULT '30', "anticipacionMinimaTortaMesaDulceDias" integer NOT NULL DEFAULT '60', "limitePedidosPorCliente" integer NOT NULL DEFAULT '1', "plazoRespuestaDias" integer NOT NULL DEFAULT '2', "plazoPagoSenaHoras" integer NOT NULL DEFAULT '48', "minutosEsperaPago" integer NOT NULL DEFAULT '15', "porcentajeSenaDefecto" numeric(5,2) NOT NULL DEFAULT '50', "diasAlertaVencimiento" integer NOT NULL DEFAULT '15', "costoManoObraHora" numeric(12,2) NOT NULL DEFAULT '0', "redondeoPrecios" integer NOT NULL DEFAULT '0', CONSTRAINT "CHK_cecdc9c2a315c9e1926cf8cfdf" CHECK ("id" = 1), CONSTRAINT "PK_a039ed622dc643e8374d4e1a4d3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "horario_atencion" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "diaSemana" smallint NOT NULL, "horaDesde" TIME NOT NULL, "horaHasta" TIME NOT NULL, CONSTRAINT "UQ_b51a5e7c49944f016026e57c5d5" UNIQUE ("diaSemana", "horaDesde"), CONSTRAINT "CHK_342933caac1c7fffb745840fd2" CHECK ("horaHasta" > "horaDesde"), CONSTRAINT "CHK_36acf7aad4a0e753eb5d36ca0b" CHECK ("diaSemana" BETWEEN 1 AND 7), CONSTRAINT "PK_14efb7e2383903de6b2fdd44c07" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "periodo_no_laborable" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fechaDesde" date NOT NULL, "fechaHasta" date NOT NULL, "motivo" character varying(255) NOT NULL, CONSTRAINT "CHK_e544613e005a8253e087d64c46" CHECK ("fechaHasta" >= "fechaDesde"), CONSTRAINT "PK_886e265128a2876cc1d2b76a795" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_venta" ADD CONSTRAINT "FK_8c7cdd27dfaecb574ad82c10ac5" FOREIGN KEY ("ventaId") REFERENCES "venta"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_venta" ADD CONSTRAINT "FK_78594dc095d33f11673cef98da2" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_venta" ADD CONSTRAINT "FK_6c1552966a863d58d313e15f3d6" FOREIGN KEY ("modalidadId") REFERENCES "modalidad_producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" ADD CONSTRAINT "FK_2e24d72d902d89fe4c416e5617e" FOREIGN KEY ("clienteId") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" ADD CONSTRAINT "FK_51d8bb9447ae32b912e19cd066f" FOREIGN KEY ("empleadoId") REFERENCES "empleado"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" ADD CONSTRAINT "FK_ede4705a0248375cbeb7eb6a63e" FOREIGN KEY ("carritoId") REFERENCES "carrito_online"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pago" ADD CONSTRAINT "FK_8de882779f3317104bd5109d2e0" FOREIGN KEY ("medioPagoId") REFERENCES "medio_pago"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "pago" ADD CONSTRAINT "FK_369d3eb021645c86e5251683552" FOREIGN KEY ("ventaId") REFERENCES "venta"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "pago" DROP CONSTRAINT "FK_369d3eb021645c86e5251683552"`,
    );
    await queryRunner.query(
      `ALTER TABLE "pago" DROP CONSTRAINT "FK_8de882779f3317104bd5109d2e0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" DROP CONSTRAINT "FK_ede4705a0248375cbeb7eb6a63e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" DROP CONSTRAINT "FK_51d8bb9447ae32b912e19cd066f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "venta" DROP CONSTRAINT "FK_2e24d72d902d89fe4c416e5617e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_venta" DROP CONSTRAINT "FK_6c1552966a863d58d313e15f3d6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_venta" DROP CONSTRAINT "FK_78594dc095d33f11673cef98da2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_venta" DROP CONSTRAINT "FK_8c7cdd27dfaecb574ad82c10ac5"`,
    );
    await queryRunner.query(`DROP TABLE "periodo_no_laborable"`);
    await queryRunner.query(`DROP TABLE "horario_atencion"`);
    await queryRunner.query(`DROP TABLE "configuracion_sistema"`);
    await queryRunner.query(`DROP TABLE "pago"`);
    await queryRunner.query(`DROP TABLE "venta"`);
    await queryRunner.query(`DROP TABLE "detalle_venta"`);
    await queryRunner.query(`DROP TABLE "medio_pago"`);
  }
}
