import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Reservas de insumos de los pedidos personalizados (decisión del 19/11/2026, etapa 2). Solo
 * agrega la tabla: los pedidos anteriores quedan sin reservas.
 */
export class AgregarReservasDeInsumos1795128483812 implements MigrationInterface {
  name = 'AgregarReservasDeInsumos1795128483812';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "reserva_insumo" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "cantidad" numeric(12,3) NOT NULL, "fechaHora" TIMESTAMP WITH TIME ZONE NOT NULL, "estado" character varying(10) NOT NULL, "pedidoId" uuid NOT NULL, "loteId" uuid NOT NULL, CONSTRAINT "CHK_0dc0162fd1279e2bdbad40b306" CHECK ("cantidad" > 0), CONSTRAINT "PK_965798135d379781335d0941a5d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_66bcb7efa1937292622590108e" ON "reserva_insumo"  ("loteId", "estado") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cd3b433494712deddfa6d5f4fe" ON "reserva_insumo"  ("pedidoId", "estado") `,
    );
    await queryRunner.query(
      `ALTER TABLE "reserva_insumo" ADD CONSTRAINT "FK_c442e6ef5079319a2586b2ba9f7" FOREIGN KEY ("pedidoId") REFERENCES "pedido"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reserva_insumo" ADD CONSTRAINT "FK_76dd25523ed1057b32bf6570a24" FOREIGN KEY ("loteId") REFERENCES "lote_insumo"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    // Como el resto de los datos importantes, los cambios quedan en la auditoría.
    await queryRunner.query(
      `CREATE TRIGGER "auditar_reserva_insumo" AFTER INSERT OR UPDATE OR DELETE ON "reserva_insumo" ` +
        `FOR EACH ROW EXECUTE FUNCTION sweetvg_auditar_cambios('ReservaInsumo', '', '')`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS "auditar_reserva_insumo" ON "reserva_insumo"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reserva_insumo" DROP CONSTRAINT "FK_76dd25523ed1057b32bf6570a24"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reserva_insumo" DROP CONSTRAINT "FK_c442e6ef5079319a2586b2ba9f7"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_cd3b433494712deddfa6d5f4fe"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_66bcb7efa1937292622590108e"`,
    );
    await queryRunner.query(`DROP TABLE "reserva_insumo"`);
  }
}
