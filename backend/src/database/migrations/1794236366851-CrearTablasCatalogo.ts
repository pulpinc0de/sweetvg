import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearTablasCatalogo1794236366851 implements MigrationInterface {
  name = 'CrearTablasCatalogo1794236366851';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "componente_producto" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "cantidad" integer NOT NULL, "productoId" uuid NOT NULL, "componenteId" uuid NOT NULL, CONSTRAINT "UQ_5bdb4fa2662bb69906912c5fa9c" UNIQUE ("productoId", "componenteId"), CONSTRAINT "CHK_0f63180ecf44b308b303a01eb6" CHECK ("productoId" <> "componenteId"), CONSTRAINT "CHK_806410d4e60dd41507dd159f94" CHECK ("cantidad" > 0), CONSTRAINT "PK_7c3ddb72e3bf95669d6d41ab58c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "modalidad_producto" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(60) NOT NULL, "unidadesBase" integer NOT NULL, "precioVenta" numeric(12,2) NOT NULL, "activo" boolean NOT NULL DEFAULT true, "productoId" uuid NOT NULL, CONSTRAINT "UQ_2eb2bf799478287f16e57daba05" UNIQUE ("productoId", "nombre"), CONSTRAINT "CHK_ff1cfacb599b260a117b43cf07" CHECK ("precioVenta" > 0), CONSTRAINT "CHK_d73cfd742c7380f302fcdf0309" CHECK ("unidadesBase" > 0), CONSTRAINT "PK_0aba8c4dd0936cd0d144bb16818" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "producto" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(150) NOT NULL, "descripcion" text, "imagenes" text array NOT NULL DEFAULT '{}', "tipoProducto" character varying(20) NOT NULL, "vendeEnVidriera" boolean NOT NULL DEFAULT false, "vendeEnMesaDulce" boolean NOT NULL DEFAULT false, "unidadBase" character varying(30) NOT NULL, "escalaMaximaMesaDulce" integer NOT NULL DEFAULT '60', "porcentajeGastosIndirectos" numeric(5,2) NOT NULL DEFAULT '0', "porcentajeMargen" numeric(5,2) NOT NULL DEFAULT '0', "activo" boolean NOT NULL DEFAULT true, "categoriaId" uuid NOT NULL, CONSTRAINT "UQ_d86d179360134b4b74bda750664" UNIQUE ("nombre"), CONSTRAINT "CHK_30e1c52c4d19f36f7679c3e67c" CHECK ("porcentajeMargen" >= 0), CONSTRAINT "CHK_16e411580fdf772eec11b76a0b" CHECK ("porcentajeGastosIndirectos" >= 0 AND "porcentajeGastosIndirectos" <= 100), CONSTRAINT "PK_5be023b11909fe103e24c740c7d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "categoria_producto" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(100) NOT NULL, "descripcion" text, CONSTRAINT "UQ_335f945efe0841d275562f11653" UNIQUE ("nombre"), CONSTRAINT "PK_0c5f3593b3052972f4d2dbbda7c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "stock_vidriera" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "cantidadDisponible" integer NOT NULL DEFAULT '0', "fechaUltimaActualizacion" TIMESTAMP WITH TIME ZONE NOT NULL, "productoId" uuid NOT NULL, CONSTRAINT "REL_8a9474c2dbf550163735a3dc8d" UNIQUE ("productoId"), CONSTRAINT "CHK_6b185b7d69e0d34fe3fe9bfaee" CHECK ("cantidadDisponible" >= 0), CONSTRAINT "PK_22058de9bcb97466862ee969870" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "componente_producto" ADD CONSTRAINT "FK_77533c90c0c165002b01c190149" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "componente_producto" ADD CONSTRAINT "FK_5d425f9b2bb3fd0a1695db5fa49" FOREIGN KEY ("componenteId") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "modalidad_producto" ADD CONSTRAINT "FK_bf5873abc384c3e889c63957df0" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "producto" ADD CONSTRAINT "FK_6465b0476dcfd393c4808d53b95" FOREIGN KEY ("categoriaId") REFERENCES "categoria_producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "stock_vidriera" ADD CONSTRAINT "FK_8a9474c2dbf550163735a3dc8dc" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "stock_vidriera" DROP CONSTRAINT "FK_8a9474c2dbf550163735a3dc8dc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "producto" DROP CONSTRAINT "FK_6465b0476dcfd393c4808d53b95"`,
    );
    await queryRunner.query(
      `ALTER TABLE "modalidad_producto" DROP CONSTRAINT "FK_bf5873abc384c3e889c63957df0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "componente_producto" DROP CONSTRAINT "FK_5d425f9b2bb3fd0a1695db5fa49"`,
    );
    await queryRunner.query(
      `ALTER TABLE "componente_producto" DROP CONSTRAINT "FK_77533c90c0c165002b01c190149"`,
    );
    await queryRunner.query(`DROP TABLE "stock_vidriera"`);
    await queryRunner.query(`DROP TABLE "categoria_producto"`);
    await queryRunner.query(`DROP TABLE "producto"`);
    await queryRunner.query(`DROP TABLE "modalidad_producto"`);
    await queryRunner.query(`DROP TABLE "componente_producto"`);
  }
}
