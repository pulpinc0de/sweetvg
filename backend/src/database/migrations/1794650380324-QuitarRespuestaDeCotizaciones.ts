import { MigrationInterface, QueryRunner } from 'typeorm';

export class QuitarRespuestaDeCotizaciones1794650380324 implements MigrationInterface {
  name = 'QuitarRespuestaDeCotizaciones1794650380324';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "detalle_sdc" DROP CONSTRAINT "CHK_2195c6b1b142facfe320e5fb9a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitud_cotizacion" DROP COLUMN "fechaRespuesta"`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_sdc" DROP COLUMN "precioCotizado"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "detalle_sdc" ADD "precioCotizado" numeric(12,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitud_cotizacion" ADD "fechaRespuesta" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "detalle_sdc" ADD CONSTRAINT "CHK_2195c6b1b142facfe320e5fb9a" CHECK ((("precioCotizado" IS NULL) OR ("precioCotizado" >= (0)::numeric)))`,
    );
  }
}
