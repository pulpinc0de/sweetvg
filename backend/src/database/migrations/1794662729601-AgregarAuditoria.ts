import { MigrationInterface, QueryRunner } from 'typeorm';

export class AgregarAuditoria1794662729601 implements MigrationInterface {
  name = 'AgregarAuditoria1794662729601';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "detalle_auditoria" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "campoModificado" character varying(60) NOT NULL, "valorAnterior" text, "valorNuevo" text, "auditoriaId" uuid NOT NULL, CONSTRAINT "PK_a897d5901fe1d1b4725ce1c921e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "tipo_accion_auditoria" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(40) NOT NULL, CONSTRAINT "UQ_a0c23141b5fe466eca3f5b93ad3" UNIQUE ("nombre"), CONSTRAINT "PK_e93ee9509b86b736b02cbe7aa89" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "auditoria" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fechaHora" TIMESTAMP WITH TIME ZONE NOT NULL, "entidadAfectada" character varying(60) NOT NULL, "idRegistroAfectado" character varying(60), "direccionIP" character varying(45), "usuarioId" uuid, "tipoAccionId" uuid NOT NULL, CONSTRAINT "PK_135fe98308816fe3a2d458e6637" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_28c189ca3c327f09a7e6a53d72" ON "auditoria"  ("fechaHora") `,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_auditoria" ADD CONSTRAINT "FK_4f3fb816477419c4b11a58a2071" FOREIGN KEY ("auditoriaId") REFERENCES "auditoria"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "auditoria" ADD CONSTRAINT "FK_f913378245e2c5fd5514691f327" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "auditoria" ADD CONSTRAINT "FK_5ade3fa8ba2e19fa22cd30482f9" FOREIGN KEY ("tipoAccionId") REFERENCES "tipo_accion_auditoria"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "auditoria" DROP CONSTRAINT "FK_5ade3fa8ba2e19fa22cd30482f9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "auditoria" DROP CONSTRAINT "FK_f913378245e2c5fd5514691f327"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_auditoria" DROP CONSTRAINT "FK_4f3fb816477419c4b11a58a2071"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_28c189ca3c327f09a7e6a53d72"`,
    );
    await queryRunner.query(`DROP TABLE "auditoria"`);
    await queryRunner.query(`DROP TABLE "tipo_accion_auditoria"`);
    await queryRunner.query(`DROP TABLE "detalle_auditoria"`);
  }
}
