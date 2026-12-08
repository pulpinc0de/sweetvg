import { MigrationInterface, QueryRunner } from 'typeorm';

export class AgregarRecetasYPreciosDeProductos1794601334497 implements MigrationInterface {
  name = 'AgregarRecetasYPreciosDeProductos1794601334497';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "historial_precio_producto" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "costoTotal" numeric(12,2) NOT NULL, "precioVenta" numeric(12,2) NOT NULL, "fechaDesde" TIMESTAMP WITH TIME ZONE NOT NULL, "fechaHasta" TIMESTAMP WITH TIME ZONE, "motivo" character varying(30) NOT NULL, "modalidadId" uuid NOT NULL, "usuarioId" uuid, CONSTRAINT "CHK_e7f503992c3dd71e5f77a32193" CHECK ("precioVenta" > 0), CONSTRAINT "CHK_89800686cbd849606118939505" CHECK ("costoTotal" >= 0), CONSTRAINT "PK_e2f1eed194c44ae80d797cb6d1b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "detalle_receta" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "cantidadRequerida" numeric(12,3) NOT NULL, "escalaId" uuid NOT NULL, "insumoId" uuid NOT NULL, "unidadMedidaId" uuid NOT NULL, CONSTRAINT "UQ_bbb266933f3b453f73432fb68ea" UNIQUE ("escalaId", "insumoId"), CONSTRAINT "CHK_423dd641f2138aa0229a34dbb5" CHECK ("cantidadRequerida" > 0), CONSTRAINT "PK_c04ac0bda18cc3df2646d80a4df" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "receta" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(150) NOT NULL, "descripcionElaboracion" text, "productoId" uuid NOT NULL, CONSTRAINT "REL_9c26cbe344e67f8da639f725fd" UNIQUE ("productoId"), CONSTRAINT "PK_f3acd9397b95e92dd92c8b089ce" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "escala_receta" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "unidadesRinde" integer NOT NULL, "tiempoElaboracionHoras" numeric(6,2) NOT NULL, "esReferencia" boolean NOT NULL DEFAULT false, "recetaId" uuid NOT NULL, CONSTRAINT "UQ_ca97f4d97632f0fc9feb8166033" UNIQUE ("recetaId", "unidadesRinde"), CONSTRAINT "CHK_2a597b04666901111cfcbdc135" CHECK ("tiempoElaboracionHoras" >= 0), CONSTRAINT "CHK_81d07d469bc1851c1590d64580" CHECK ("unidadesRinde" > 0), CONSTRAINT "PK_8b033d2725dfe6a1f1a068d577e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_e9fcc3fb77d6b554e2ecda9df1" ON "escala_receta"  ("recetaId") WHERE "esReferencia" = true`,
    );
    await queryRunner.query(
      `ALTER TABLE "historial_precio_producto" ADD CONSTRAINT "FK_b97ce10b5cffbdd5421976cd287" FOREIGN KEY ("modalidadId") REFERENCES "modalidad_producto"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "historial_precio_producto" ADD CONSTRAINT "FK_20d8b1b95f9e65f1fbbf55869c1" FOREIGN KEY ("usuarioId") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_receta" ADD CONSTRAINT "FK_491f56585539c2f3c928c88ea6e" FOREIGN KEY ("escalaId") REFERENCES "escala_receta"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_receta" ADD CONSTRAINT "FK_f90d5fc78753028507a2febbfdf" FOREIGN KEY ("insumoId") REFERENCES "insumo"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_receta" ADD CONSTRAINT "FK_17fa432f0146564cb4bf8267af7" FOREIGN KEY ("unidadMedidaId") REFERENCES "unidad_medida"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" ADD CONSTRAINT "FK_9c26cbe344e67f8da639f725fd4" FOREIGN KEY ("productoId") REFERENCES "producto"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "escala_receta" ADD CONSTRAINT "FK_df046aff14dae050105e8c91f79" FOREIGN KEY ("recetaId") REFERENCES "receta"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "escala_receta" DROP CONSTRAINT "FK_df046aff14dae050105e8c91f79"`,
    );
    await queryRunner.query(
      `ALTER TABLE "receta" DROP CONSTRAINT "FK_9c26cbe344e67f8da639f725fd4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_receta" DROP CONSTRAINT "FK_17fa432f0146564cb4bf8267af7"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_receta" DROP CONSTRAINT "FK_f90d5fc78753028507a2febbfdf"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_receta" DROP CONSTRAINT "FK_491f56585539c2f3c928c88ea6e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "historial_precio_producto" DROP CONSTRAINT "FK_20d8b1b95f9e65f1fbbf55869c1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "historial_precio_producto" DROP CONSTRAINT "FK_b97ce10b5cffbdd5421976cd287"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e9fcc3fb77d6b554e2ecda9df1"`,
    );
    await queryRunner.query(`DROP TABLE "escala_receta"`);
    await queryRunner.query(`DROP TABLE "receta"`);
    await queryRunner.query(`DROP TABLE "detalle_receta"`);
    await queryRunner.query(`DROP TABLE "historial_precio_producto"`);
  }
}
