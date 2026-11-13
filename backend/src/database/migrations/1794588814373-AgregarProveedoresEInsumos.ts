import { MigrationInterface, QueryRunner } from 'typeorm';

export class AgregarProveedoresEInsumos1794588814373 implements MigrationInterface {
  name = 'AgregarProveedoresEInsumos1794588814373';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "proveedor" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(150) NOT NULL, "contacto" character varying(100), "email" character varying(254) NOT NULL, "telefono" character varying(30) NOT NULL, "observaciones" text, "activo" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_0b402d9d1ecd20001e5fd310fd5" UNIQUE ("nombre"), CONSTRAINT "UQ_fab6895dc7ef26a807842b48e35" UNIQUE ("email"), CONSTRAINT "PK_405f60886417ece76cb5681550a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "unidad_medida" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(30) NOT NULL, "sigla" character varying(10) NOT NULL, CONSTRAINT "UQ_faa03befffafa5c8bf50ef94e4e" UNIQUE ("nombre"), CONSTRAINT "UQ_41eaac4c330bc5c1e3056693ef4" UNIQUE ("sigla"), CONSTRAINT "PK_a0dad78a29ef378d8339d6b3d69" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "insumo" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "nombre" character varying(100) NOT NULL, "descripcion" text, "stockMinimo" numeric(12,3), "stockMaximo" numeric(12,3), "esPerecedero" boolean NOT NULL, "activo" boolean NOT NULL DEFAULT true, "unidadMedidaId" uuid NOT NULL, "proveedorPrincipalId" uuid, CONSTRAINT "UQ_4670a28d23f5e4fb1de4159008a" UNIQUE ("nombre"), CONSTRAINT "CHK_a7a0b420645cd27a511beb586c" CHECK ("stockMinimo" >= 0 AND "stockMinimo" < "stockMaximo"), CONSTRAINT "CHK_624a73a13ce630bcddf99cdb66" CHECK (("stockMinimo" IS NULL) = ("stockMaximo" IS NULL)), CONSTRAINT "PK_5d2039ce43d4611cfaf0a04f879" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "insumo" ADD CONSTRAINT "FK_b76a530aeb6e845345e261c2970" FOREIGN KEY ("unidadMedidaId") REFERENCES "unidad_medida"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "insumo" ADD CONSTRAINT "FK_2e6a956c2941eb2122590cb6e80" FOREIGN KEY ("proveedorPrincipalId") REFERENCES "proveedor"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "insumo" DROP CONSTRAINT "FK_2e6a956c2941eb2122590cb6e80"`,
    );
    await queryRunner.query(
      `ALTER TABLE "insumo" DROP CONSTRAINT "FK_b76a530aeb6e845345e261c2970"`,
    );
    await queryRunner.query(`DROP TABLE "insumo"`);
    await queryRunner.query(`DROP TABLE "unidad_medida"`);
    await queryRunner.query(`DROP TABLE "proveedor"`);
  }
}
