import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearTablasCarrito1794240618877 implements MigrationInterface {
  name = 'CrearTablasCarrito1794240618877';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "item_carrito" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "cantidad" integer NOT NULL, "precioUnitarioVigente" numeric(12,2) NOT NULL, "carritoId" uuid NOT NULL, "productoId" uuid NOT NULL, "modalidadId" uuid NOT NULL, CONSTRAINT "UQ_467b9020eea5a84675c0b9b0b84" UNIQUE ("carritoId", "modalidadId"), CONSTRAINT "CHK_594f3d64a2b6757ce2314311b7" CHECK ("cantidad" > 0), CONSTRAINT "PK_7ffd238365aef11a8f4636ff950" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "carrito_online" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fechaCreacion" TIMESTAMP WITH TIME ZONE NOT NULL, "fechaUltimaModificacion" TIMESTAMP WITH TIME ZONE NOT NULL, "estado" character varying(20) NOT NULL DEFAULT 'Activo', "clienteId" uuid NOT NULL, CONSTRAINT "PK_a4ca466c66e3523ad1a30e63f9d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_carrito_activo_por_cliente" ON "carrito_online"  ("clienteId") WHERE "estado" = 'Activo'`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_carrito" ADD CONSTRAINT "FK_cb3eb3056be92bf1b0d1bfe4c79" FOREIGN KEY ("carritoId") REFERENCES "carrito_online"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_carrito" ADD CONSTRAINT "FK_2e9a49d3df2f5cd8aa70c28ef6b" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_carrito" ADD CONSTRAINT "FK_89b1edece61d5f203cae2c385d8" FOREIGN KEY ("modalidadId") REFERENCES "modalidad_producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "carrito_online" ADD CONSTRAINT "FK_a2cd1ea2342e810c72621b64118" FOREIGN KEY ("clienteId") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "carrito_online" DROP CONSTRAINT "FK_a2cd1ea2342e810c72621b64118"`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_carrito" DROP CONSTRAINT "FK_89b1edece61d5f203cae2c385d8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_carrito" DROP CONSTRAINT "FK_2e9a49d3df2f5cd8aa70c28ef6b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "item_carrito" DROP CONSTRAINT "FK_cb3eb3056be92bf1b0d1bfe4c79"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_carrito_activo_por_cliente"`,
    );
    await queryRunner.query(`DROP TABLE "carrito_online"`);
    await queryRunner.query(`DROP TABLE "item_carrito"`);
  }
}
