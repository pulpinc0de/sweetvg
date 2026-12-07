import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * El correo de la campaña de reactivación nombra los productos que más compró el cliente
 * ({productos_favoritos}). Solo se actualiza la plantilla si todavía es el texto original: una
 * que el Administrador haya escrito o cambiado no se toca. No cambia el esquema.
 */
const ANTERIOR =
    "Hola {nombre_cliente}:\n\n" +
    "Hace un tiempo que no pasás por SweetVG y te extrañamos. Tenemos novedades en " +
    "{categoria_favorita} y en toda la vidriera, recién hechas.\n\n" +
    "Te esperamos en el local o en la tienda online. ¡Gracias por elegirnos!";

const NUEVA =
    "Hola {nombre_cliente}:\n\n" +
    "Hace un tiempo que no pasás por SweetVG y te extrañamos. Sabemos que te gustan " +
    "{productos_favoritos}: tenemos novedades en {categoria_favorita} y en toda la vidriera, " +
    "recién hechas.\n\n" +
    "Te esperamos en el local o en la tienda online. ¡Gracias por elegirnos!";

export class ProductosFavoritosEnElCorreoDeLaCampana1796500000000 implements MigrationInterface {
    name = 'ProductosFavoritosEnElCorreoDeLaCampana1796500000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`UPDATE "campana_reactivacion" SET "plantillaCorreo" = $1 WHERE "plantillaCorreo" = $2`, [NUEVA, ANTERIOR]);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`UPDATE "campana_reactivacion" SET "plantillaCorreo" = $1 WHERE "plantillaCorreo" = $2`, [ANTERIOR, NUEVA]);
    }
}
