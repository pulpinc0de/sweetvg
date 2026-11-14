import { MigrationInterface, QueryRunner } from 'typeorm';

export class AgregarCampanaReactivacion1794659943958 implements MigrationInterface {
  name = 'AgregarCampanaReactivacion1794659943958';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "campana_reactivacion" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "umbralInactividadDias" integer NOT NULL DEFAULT '60', "plantillaCorreo" text NOT NULL, "plantillaCorreoSinCompras" text NOT NULL, "diaEjecucion" smallint NOT NULL DEFAULT '1', "horaEjecucion" TIME NOT NULL DEFAULT '09:00:00', "diasSeguimiento" integer NOT NULL DEFAULT '30', "activa" boolean NOT NULL DEFAULT false, CONSTRAINT "CHK_43d9faa6592b0f12f2f081d709" CHECK ("diasSeguimiento" >= 1), CONSTRAINT "CHK_48cccdb3d89aafd3ee7ddef75b" CHECK ("diaEjecucion" BETWEEN 1 AND 7), CONSTRAINT "CHK_f35792d39ed84e314d455d3e1a" CHECK ("umbralInactividadDias" >= 7), CONSTRAINT "PK_a67a4feb428020593d353ec97f3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "ejecucion_campana" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fechaEjecucion" TIMESTAMP WITH TIME ZONE NOT NULL, "umbralAplicadoDias" integer NOT NULL, "campanaId" uuid NOT NULL, CONSTRAINT "CHK_8740180639596d7a0cd6a54613" CHECK ("umbralAplicadoDias" >= 7), CONSTRAINT "PK_de71a57fe9d1b106e9f8924dfe5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "cliente_campana" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fechaContacto" TIMESTAMP WITH TIME ZONE NOT NULL, "fechaReactivacion" TIMESTAMP WITH TIME ZONE, "estado" character varying(15) NOT NULL, "tipoMensaje" character varying(15) NOT NULL, "ejecucionId" uuid NOT NULL, "clienteId" uuid NOT NULL, CONSTRAINT "PK_6e69f60e0fafcdd5aa4b9890477" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_19cf5f067e49168f1355b2d53d" ON "cliente_campana"  ("ejecucionId", "clienteId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "ejecucion_campana" ADD CONSTRAINT "FK_e2ebe98877b77f77be4afe98fdc" FOREIGN KEY ("campanaId") REFERENCES "campana_reactivacion"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cliente_campana" ADD CONSTRAINT "FK_146d12f088fba5e338eb619a697" FOREIGN KEY ("ejecucionId") REFERENCES "ejecucion_campana"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cliente_campana" ADD CONSTRAINT "FK_ff5c6198e69647c31813bc9c775" FOREIGN KEY ("clienteId") REFERENCES "cliente"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cliente_campana" DROP CONSTRAINT "FK_ff5c6198e69647c31813bc9c775"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cliente_campana" DROP CONSTRAINT "FK_146d12f088fba5e338eb619a697"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ejecucion_campana" DROP CONSTRAINT "FK_e2ebe98877b77f77be4afe98fdc"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_19cf5f067e49168f1355b2d53d"`,
    );
    await queryRunner.query(`DROP TABLE "cliente_campana"`);
    await queryRunner.query(`DROP TABLE "ejecucion_campana"`);
    await queryRunner.query(`DROP TABLE "campana_reactivacion"`);
  }
}
