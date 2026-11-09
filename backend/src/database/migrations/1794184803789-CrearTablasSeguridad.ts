import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrearTablasSeguridad1794184803789 implements MigrationInterface {
  name = 'CrearTablasSeguridad1794184803789';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "persona" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(100) NOT NULL, "apellido" character varying(100) NOT NULL, "telefono" character varying(15), "email" character varying(255), CONSTRAINT "UQ_86ae2f9d6da4482363f832340bf" UNIQUE ("email"), CONSTRAINT "PK_13aefc75f60510f2be4cd243d71" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "cliente" ("id" uuid NOT NULL, "estado" character varying(20) NOT NULL DEFAULT 'Activo', "fechaRegistro" date NOT NULL, "canalAlta" character varying(20) NOT NULL, "fechaUltimaCompra" date, "notaInterna" text, CONSTRAINT "PK_18990e8df6cf7fe71b9dc0f5f39" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "rol" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(50) NOT NULL, "descripcion" character varying(255) NOT NULL, CONSTRAINT "UQ_9792c580a992d554ee1621c5b45" UNIQUE ("nombre"), CONSTRAINT "PK_c93a22388638fac311781c7f2dd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "usuario" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "contrasena" character varying(100), "activo" boolean NOT NULL DEFAULT true, "ultimoAcceso" TIMESTAMP WITH TIME ZONE, "intentosFallidos" integer NOT NULL DEFAULT '0', "bloqueadoHasta" TIMESTAMP WITH TIME ZONE, "origenAuth" character varying(20) NOT NULL DEFAULT 'Credenciales', "tokenRecuperacion" character varying(64), "fechaExpiracionToken" TIMESTAMP WITH TIME ZONE, "personaId" uuid NOT NULL, "rolId" uuid NOT NULL, CONSTRAINT "REL_aa5c122ee9bc3ce4daf6af75dd" UNIQUE ("personaId"), CONSTRAINT "PK_a56c58e5cabaa04fb2c98d2d7e2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "empleado" ("id" uuid NOT NULL, "estado" character varying(20) NOT NULL DEFAULT 'Activo', "fechaAlta" date NOT NULL, "fechaBaja" date, "primerLogin" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_d15e7688d5ed23e9fdb570b2e5d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "sesion" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "token" character varying(64) NOT NULL, "fechaInicio" TIMESTAMP WITH TIME ZONE NOT NULL, "fechaCierre" TIMESTAMP WITH TIME ZONE, "estado" character varying(20) NOT NULL DEFAULT 'Activa', "usuarioId" uuid NOT NULL, CONSTRAINT "UQ_9cc3f83032ae2dbb39ed51b9dab" UNIQUE ("token"), CONSTRAINT "PK_387b737518873760846bfd886f7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "cliente" ADD CONSTRAINT "FK_18990e8df6cf7fe71b9dc0f5f39" FOREIGN KEY ("id") REFERENCES "persona"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuario" ADD CONSTRAINT "FK_aa5c122ee9bc3ce4daf6af75dde" FOREIGN KEY ("personaId") REFERENCES "persona"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuario" ADD CONSTRAINT "FK_611daf5befc024d9e0bd7bdf4da" FOREIGN KEY ("rolId") REFERENCES "rol"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "empleado" ADD CONSTRAINT "FK_d15e7688d5ed23e9fdb570b2e5d" FOREIGN KEY ("id") REFERENCES "persona"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sesion" ADD CONSTRAINT "FK_bf159a00d8e5bdd852e1f4748f3" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sesion" DROP CONSTRAINT "FK_bf159a00d8e5bdd852e1f4748f3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "empleado" DROP CONSTRAINT "FK_d15e7688d5ed23e9fdb570b2e5d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuario" DROP CONSTRAINT "FK_611daf5befc024d9e0bd7bdf4da"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usuario" DROP CONSTRAINT "FK_aa5c122ee9bc3ce4daf6af75dde"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cliente" DROP CONSTRAINT "FK_18990e8df6cf7fe71b9dc0f5f39"`,
    );
    await queryRunner.query(`DROP TABLE "sesion"`);
    await queryRunner.query(`DROP TABLE "empleado"`);
    await queryRunner.query(`DROP TABLE "usuario"`);
    await queryRunner.query(`DROP TABLE "rol"`);
    await queryRunner.query(`DROP TABLE "cliente"`);
    await queryRunner.query(`DROP TABLE "persona"`);
  }
}
