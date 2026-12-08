import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Recetas por kilo de los sabores y rellenos (decisión del 19/11/2026, etapa 1): una receta pasa
 * a pertenecer a un producto o a una opción de torta, nunca a las dos. Solo agrega: las recetas de
 * productos que ya existen no cambian.
 */
export class AgregarRecetasDeTorta1795123591306 implements MigrationInterface {
  name = 'AgregarRecetasDeTorta1795123591306';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "receta" ADD "opcionTortaId" uuid`);
    await queryRunner.query(
      `ALTER TABLE "receta" ADD CONSTRAINT "UQ_f034e02550779997713919ded25" UNIQUE ("opcionTortaId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" DROP CONSTRAINT "FK_9c26cbe344e67f8da639f725fd4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" ALTER COLUMN "productoId" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" ADD CONSTRAINT "CHK_ebc047452d49800276caf87000" CHECK (("productoId" IS NULL) <> ("opcionTortaId" IS NULL))`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" ADD CONSTRAINT "FK_9c26cbe344e67f8da639f725fd4" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" ADD CONSTRAINT "FK_f034e02550779997713919ded25" FOREIGN KEY ("opcionTortaId") REFERENCES "opcion_torta"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "receta" DROP CONSTRAINT "FK_f034e02550779997713919ded25"`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" DROP CONSTRAINT "FK_9c26cbe344e67f8da639f725fd4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" DROP CONSTRAINT "CHK_ebc047452d49800276caf87000"`,
    );
    // Volver atrás quita las recetas de sabores y rellenos: sin ellas el producto vuelve a ser obligatorio.
    await queryRunner.query(
      `DELETE FROM "receta" WHERE "opcionTortaId" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" ALTER COLUMN "productoId" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" ADD CONSTRAINT "FK_9c26cbe344e67f8da639f725fd4" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" DROP CONSTRAINT "UQ_f034e02550779997713919ded25"`,
    );
    await queryRunner.query(`ALTER TABLE "receta" DROP COLUMN "opcionTortaId"`);
  }
}
