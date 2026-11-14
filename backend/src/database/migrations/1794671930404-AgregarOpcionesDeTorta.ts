import { MigrationInterface, QueryRunner } from 'typeorm';

/** Los sabores y rellenos que se ofrecían fijos en el código: [código guardado, nombre]. */
const SABORES: [string, string][] = [
  ['Marmolado', 'Marmolado'],
  ['Chocolate', 'Chocolate'],
  ['Cafe', 'Café'],
  ['Vainilla', 'Vainilla'],
  ['Limon', 'Limón'],
];
const RELLENOS: [string, string][] = [
  ['DulceDeLeche', 'Dulce de leche'],
  ['HojaldreYDulceDeLeche', 'Hojaldre y dulce de leche'],
  ['CremaDeFrutosRojos', 'Crema de frutos rojos'],
  ['CremaConFrutilla', 'Crema con frutilla'],
  ['Nutella', 'Nutella'],
  ['CremaOreo', 'Crema Oreo'],
];

/**
 * Sabores y rellenos de la torta personalizada administrables (antes fijos en el código). Se crean
 * con los mismos valores de siempre, y los pisos ya guardados pasan del código al nombre
 * ("DulceDeLeche" → "Dulce de leche"). Escrita a mano: la generada borraba y volvía a crear las
 * columnas, y con eso se perdían los datos de los pedidos.
 */
export class AgregarOpcionesDeTorta1794671930404 implements MigrationInterface {
  name = 'AgregarOpcionesDeTorta1794671930404';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "opcion_torta" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(60) NOT NULL, "tipo" character varying(10) NOT NULL, "activo" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_961293f9d96c510e7c63efca3ca" PRIMARY KEY ("id"))`,
    );
    // El nombre no se repite dentro de un tipo, sin distinguir mayúsculas.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_opcion_torta_tipo_nombre" ON "opcion_torta" ("tipo", lower("nombre"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ALTER COLUMN "sabor" TYPE character varying(60)`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ALTER COLUMN "relleno" TYPE character varying(60)`,
    );

    for (const [tipo, lista, columna] of [
      ['Sabor', SABORES, 'sabor'],
      ['Relleno', RELLENOS, 'relleno'],
    ] as const) {
      for (const [codigo, nombre] of lista) {
        await queryRunner.query(
          `INSERT INTO "opcion_torta" ("nombre", "tipo") VALUES ($1, $2)`,
          [nombre, tipo],
        );
        if (codigo !== nombre) {
          await queryRunner.query(
            `UPDATE "piso_torta" SET "${columna}" = $1 WHERE "${columna}" = $2`,
            [nombre, codigo],
          );
        }
      }
    }

    // Como el resto de los datos importantes, los cambios quedan en la auditoría.
    await queryRunner.query(
      `CREATE TRIGGER "auditar_opcion_torta" AFTER INSERT OR UPDATE OR DELETE ON "opcion_torta" ` +
        `FOR EACH ROW EXECUTE FUNCTION sweetvg_auditar_cambios('OpcionTorta', '', '')`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS "auditar_opcion_torta" ON "opcion_torta"`,
    );
    for (const [lista, columna] of [
      [SABORES, 'sabor'],
      [RELLENOS, 'relleno'],
    ] as const) {
      for (const [codigo, nombre] of lista) {
        if (codigo !== nombre) {
          await queryRunner.query(
            `UPDATE "piso_torta" SET "${columna}" = $1 WHERE "${columna}" = $2`,
            [codigo, nombre],
          );
        }
      }
    }
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ALTER COLUMN "relleno" TYPE character varying(30)`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ALTER COLUMN "sabor" TYPE character varying(20)`,
    );
    await queryRunner.query(`DROP INDEX "UQ_opcion_torta_tipo_nombre"`);
    await queryRunner.query(`DROP TABLE "opcion_torta"`);
  }
}
