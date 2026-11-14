import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Quita el tamaño de los pisos de la torta (decisión del 14/11/2026): el precio y las porciones
 * salen del peso, y un tamaño "pequeño" de 10 kg era una contradicción que nada controlaba.
 */
export class QuitarTamanoDePisoTorta1794679452145 implements MigrationInterface {
  name = 'QuitarTamanoDePisoTorta1794679452145';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "piso_torta" DROP COLUMN "tamano"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Los tamaños borrados no se recuperan: los pisos existentes vuelven como "Mediano".
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ADD "tamano" character varying(50) NOT NULL DEFAULT 'Mediano'`,
    );
    await queryRunner.query(
      `ALTER TABLE "piso_torta" ALTER COLUMN "tamano" DROP DEFAULT`,
    );
  }
}
