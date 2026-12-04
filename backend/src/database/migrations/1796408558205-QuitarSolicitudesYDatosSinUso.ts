import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migración final: quita lo que quedó sin uso desde que el cliente compra directo (solicitudes de
 * pedido online y sus plazos) y el proveedor principal de los insumos (lo reemplazó la lista de
 * proveedores). Borra datos: se corre con un respaldo previo. Los pedidos que habían nacido de una
 * solicitud se conservan; `down` rehace la estructura, pero no devuelve los datos.
 */
export class QuitarSolicitudesYDatosSinUso1796408558205 implements MigrationInterface {
  name = 'QuitarSolicitudesYDatosSinUso1796408558205';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Los pisos que eran solo de una solicitud (un pedido tiene su propia copia).
    await queryRunner.query(
      `DELETE FROM "piso_torta" WHERE "pedidoId" IS NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "piso_torta" DROP CONSTRAINT "CHK_b8a76b930b550cd1619a98b9d6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" DROP CONSTRAINT "UQ_e5fdf18eb06164fa91513d569fc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" DROP CONSTRAINT "FK_993fe01658a48c4df46cb934e5a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" DROP COLUMN "solicitudId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ALTER COLUMN "pedidoId" SET NOT NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "pedido" DROP CONSTRAINT "FK_a393683b47ae24fa0b464c4991d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedido" DROP CONSTRAINT "REL_a393683b47ae24fa0b464c4991"`,
    );
    await queryRunner.query(`ALTER TABLE "pedido" DROP COLUMN "solicitudId"`);

    // Con las tablas se van sus índices, su secuencia y su trigger de auditoría.
    await queryRunner.query(`DROP TABLE "item_solicitud"`);
    await queryRunner.query(`DROP TABLE "solicitud_pedido_online"`);

    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "plazoRespuestaDias"`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" DROP COLUMN "plazoPagoSenaHoras"`,
    );

    await queryRunner.query(
      `ALTER TABLE "insumo" DROP CONSTRAINT "FK_2e6a956c2941eb2122590cb6e80"`,
    );
    await queryRunner.query(
      `ALTER TABLE "insumo" DROP COLUMN "proveedorPrincipalId"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "insumo" ADD "proveedorPrincipalId" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "insumo" ADD CONSTRAINT "FK_2e6a956c2941eb2122590cb6e80" FOREIGN KEY ("proveedorPrincipalId") REFERENCES "proveedor"("id") ON DELETE RESTRICT`,
    );

    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "plazoRespuestaDias" integer NOT NULL DEFAULT 2`,
    );
    await queryRunner.query(
      `ALTER TABLE "configuracion_sistema" ADD "plazoPagoSenaHoras" integer NOT NULL DEFAULT 48`,
    );

    await queryRunner.query(`
      CREATE TABLE "solicitud_pedido_online" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "numeroSolicitud" SERIAL NOT NULL,
        "fechaSolicitud" timestamptz NOT NULL,
        "tipoPedido" varchar(30) NOT NULL,
        "cubierta" varchar(20),
        "tematica" text,
        "dedicatoria" varchar(150),
        "fechaRetiroSolicitada" timestamptz NOT NULL,
        "imagenesReferencia" text[] NOT NULL DEFAULT '{}',
        "estado" varchar(20) NOT NULL DEFAULT 'Pendiente',
        "fechaLimiteRespuesta" timestamptz NOT NULL,
        "fechaProcesamiento" timestamptz,
        "motivoRechazo" varchar(100),
        "mensajeRechazo" text,
        "clienteId" uuid NOT NULL,
        "procesadaPorId" uuid,
        "solicitudOriginalId" uuid,
        CONSTRAINT "PK_d2f2c9495672bcde4ac61065f49" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_5f653f5df7b715937a242b323e3" UNIQUE ("numeroSolicitud"),
        CONSTRAINT "REL_af7ef819a0b3c2f4f607e7e22f" UNIQUE ("solicitudOriginalId"),
        CONSTRAINT "FK_1da6fc82df8fb58fef589b35817" FOREIGN KEY ("clienteId") REFERENCES "cliente"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_5cadad00c427fc26569f22bcded" FOREIGN KEY ("procesadaPorId") REFERENCES "usuario"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_af7ef819a0b3c2f4f607e7e22fb" FOREIGN KEY ("solicitudOriginalId") REFERENCES "solicitud_pedido_online"("id") ON DELETE RESTRICT
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_solicitud_cliente_estado" ON "solicitud_pedido_online" ("clienteId", "estado")`,
    );
    await queryRunner.query(
      `CREATE TRIGGER auditar_solicitud_pedido_online AFTER INSERT OR UPDATE OR DELETE ON "solicitud_pedido_online" FOR EACH ROW EXECUTE FUNCTION sweetvg_auditar_cambios('SolicitudPedidoOnline', '', '')`,
    );
    await queryRunner.query(`
      CREATE TABLE "item_solicitud" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "cantidad" integer NOT NULL,
        "precioUnitarioVigente" numeric(12,2) NOT NULL,
        "solicitudId" uuid NOT NULL,
        "productoId" uuid NOT NULL,
        "modalidadId" uuid NOT NULL,
        CONSTRAINT "PK_e6eff16828e3e32a96797cbd421" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_ec6391d9feab829d801d2eb51c" CHECK ("cantidad" > 0),
        CONSTRAINT "UQ_6bf67e9c86e50c33eeb742e1d51" UNIQUE ("solicitudId", "productoId"),
        CONSTRAINT "FK_d2d4ac737255c8916e893757003" FOREIGN KEY ("solicitudId") REFERENCES "solicitud_pedido_online"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_3526fb135980ffa4694e76f5d5a" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_fed7fc17826422edf2f48be1ac9" FOREIGN KEY ("modalidadId") REFERENCES "modalidad_producto"("id") ON DELETE RESTRICT
      )`);

    await queryRunner.query(`ALTER TABLE "pedido" ADD "solicitudId" uuid`);
    await queryRunner.query(
      `ALTER TABLE "pedido" ADD CONSTRAINT "REL_a393683b47ae24fa0b464c4991" UNIQUE ("solicitudId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "pedido" ADD CONSTRAINT "FK_a393683b47ae24fa0b464c4991d" FOREIGN KEY ("solicitudId") REFERENCES "solicitud_pedido_online"("id") ON DELETE RESTRICT`,
    );

    await queryRunner.query(
      `ALTER TABLE "piso_torta" ALTER COLUMN "pedidoId" DROP NOT NULL`,
    );
    await queryRunner.query(`ALTER TABLE "piso_torta" ADD "solicitudId" uuid`);
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ADD CONSTRAINT "FK_993fe01658a48c4df46cb934e5a" FOREIGN KEY ("solicitudId") REFERENCES "solicitud_pedido_online"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ADD CONSTRAINT "UQ_e5fdf18eb06164fa91513d569fc" UNIQUE ("solicitudId", "numeroPiso")`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ADD CONSTRAINT "CHK_b8a76b930b550cd1619a98b9d6" CHECK (("solicitudId" IS NULL) <> ("pedidoId" IS NULL))`,
    );
  }
}
