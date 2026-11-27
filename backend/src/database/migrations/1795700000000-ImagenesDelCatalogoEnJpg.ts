import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Las imágenes del catálogo de ejemplo pasan de ilustraciones (.svg) a fotos (.jpg), en
 * frontend/public/catalogo. Solo cambia esas rutas exactas: una imagen que el Administrador haya
 * cargado o cambiado desde el panel no se toca. No cambia el esquema.
 */
const ARCHIVOS = [
    "alfajores-de-maicena",
    "caja-dulce-clasica",
    "chocotorta",
    "cupcakes-de-vainilla",
    "medialunas-de-manteca",
    "mini-cupcakes",
    "pack-desayuno",
    "pack-tarta-y-torta",
    "pastelitos-de-membrillo",
    "tarta-de-frutilla",
    "tarta-de-limon",
    "torta-de-frutos-rojos",
    "torta-oreo",
    "torta-rogel",
    "torta-selva-negra",
];

export class ImagenesDelCatalogoEnJpg1795700000000 implements MigrationInterface {
    name = 'ImagenesDelCatalogoEnJpg1795700000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await cambiarExtension(queryRunner, "svg", "jpg");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await cambiarExtension(queryRunner, "jpg", "svg");
    }
}

async function cambiarExtension(queryRunner: QueryRunner, de: string, a: string): Promise<void> {
    for (const archivo of ARCHIVOS) {
        const anterior = `/catalogo/${archivo}.${de}`;
        await queryRunner.query(
            `UPDATE "producto" SET "imagenes" = array_replace("imagenes", $1, $2) WHERE $1 = ANY("imagenes")`,
            [anterior, `/catalogo/${archivo}.${a}`],
        );
    }
}
