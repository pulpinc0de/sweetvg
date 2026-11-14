import { MigrationInterface, QueryRunner } from 'typeorm';

export class AgregarProduccionYMermaDeVidriera1794603882944 implements MigrationInterface {
  name = 'AgregarProduccionYMermaDeVidriera1794603882944';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "produccion_vidriera" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fechaHora" TIMESTAMP WITH TIME ZONE NOT NULL, "cantidadEscalas" integer NOT NULL, "productoId" uuid NOT NULL, "escalaId" uuid NOT NULL, "usuarioId" uuid NOT NULL, CONSTRAINT "CHK_26d01e6871a62e4a984b3a067a" CHECK ("cantidadEscalas" > 0), CONSTRAINT "PK_49257c5177165a2b3801b5afc62" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "merma_vidriera" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fechaHora" TIMESTAMP WITH TIME ZONE NOT NULL, "cantidad" integer NOT NULL, "motivo" character varying(200) NOT NULL, "productoId" uuid NOT NULL, "usuarioId" uuid NOT NULL, CONSTRAINT "CHK_7c3c41d91389680bcbe60de866" CHECK ("cantidad" > 0), CONSTRAINT "PK_f1cd617671c898cdfba5497021e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "movimiento_insumo" ADD "produccionVidrieraId" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "produccion_vidriera" ADD CONSTRAINT "FK_615bee463f74b9380c3f1c67ea3" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "produccion_vidriera" ADD CONSTRAINT "FK_243519d4edd3778b9922d40c791" FOREIGN KEY ("escalaId") REFERENCES "escala_receta"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "produccion_vidriera" ADD CONSTRAINT "FK_4f087b84f8df6af14f16a6592d2" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "movimiento_insumo" ADD CONSTRAINT "FK_8d264204e2b358ffc085b099ce4" FOREIGN KEY ("produccionVidrieraId") REFERENCES "produccion_vidriera"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "merma_vidriera" ADD CONSTRAINT "FK_38423634e1a85419c08c9525e13" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "merma_vidriera" ADD CONSTRAINT "FK_765706c1f73035f353fa7d051a3" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "merma_vidriera" DROP CONSTRAINT "FK_765706c1f73035f353fa7d051a3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "merma_vidriera" DROP CONSTRAINT "FK_38423634e1a85419c08c9525e13"`,
    );
    await queryRunner.query(
      `ALTER TABLE "movimiento_insumo" DROP CONSTRAINT "FK_8d264204e2b358ffc085b099ce4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "produccion_vidriera" DROP CONSTRAINT "FK_4f087b84f8df6af14f16a6592d2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "produccion_vidriera" DROP CONSTRAINT "FK_243519d4edd3778b9922d40c791"`,
    );
    await queryRunner.query(
      `ALTER TABLE "produccion_vidriera" DROP CONSTRAINT "FK_615bee463f74b9380c3f1c67ea3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "movimiento_insumo" DROP COLUMN "produccionVidrieraId"`,
    );
    await queryRunner.query(`DROP TABLE "merma_vidriera"`);
    await queryRunner.query(`DROP TABLE "produccion_vidriera"`);
  }
}
