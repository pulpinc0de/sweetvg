import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Tablas que se auditan: [tabla, concepto, columnas que no se registran, columnas protegidas].
 * Las no registradas cambian solas o en cada uso (último acceso, stock que se consume) y solo
 * generarían ruido. De las protegidas (contraseñas y claves) nunca se guarda el valor.
 */
const TABLAS_AUDITADAS: [string, string, string[], string[]][] = [
  ['persona', 'Persona', [], []],
  [
    'usuario',
    'Usuario',
    ['ultimoAcceso', 'intentosFallidos'],
    ['contrasena', 'tokenRecuperacion'],
  ],
  ['empleado', 'Empleado', [], []],
  ['cliente', 'Cliente', ['fechaUltimaCompra'], []],
  ['venta', 'Venta', [], []],
  ['pago', 'Pago', [], []],
  ['cierre_caja', 'CierreCaja', [], []],
  ['pedido', 'Pedido', [], []],
  ['estimacion_costo_torta', 'EstimacionCostoTorta', [], []],
  ['solicitud_pedido_online', 'SolicitudPedidoOnline', [], []],
  ['orden_de_produccion', 'OrdenDeProduccion', [], []],
  ['categoria_producto', 'CategoriaProducto', [], []],
  ['producto', 'Producto', [], []],
  ['modalidad_producto', 'ModalidadProducto', [], []],
  ['produccion_vidriera', 'ProduccionVidriera', [], []],
  ['merma_vidriera', 'MermaVidriera', [], []],
  ['insumo', 'Insumo', [], []],
  ['lote_insumo', 'LoteInsumo', ['cantidadRestante'], []],
  ['movimiento_insumo', 'MovimientoInsumo', [], []],
  ['proveedor', 'Proveedor', [], []],
  ['solicitud_cotizacion', 'SolicitudCotizacion', [], []],
  ['configuracion_sistema', 'ConfiguracionSistema', [], []],
  ['periodo_no_laborable', 'PeriodoNoLaborable', [], []],
  ['campana_reactivacion', 'CampanaReactivacion', [], []],
  ['ejecucion_campana', 'EjecucionCampana', [], []],
];

const TIPOS_DE_ACCION = [
  'Alta',
  'Modificacion',
  'Baja',
  'InicioSesion',
  'InicioSesionFallido',
  'CierreSesion',
  'ConsultaReporte',
  'ExportacionReporte',
];

/**
 * Auditoría de los cambios de datos con triggers de la base: cada alta, modificación o baja de una
 * tabla auditada queda en `auditoria`, con cada campo que cambió (valor anterior y nuevo) en
 * `detalle_auditoria`. El usuario y la IP los informa la aplicación en cada conexión
 * (`sweetvg.usuario_id` y `sweetvg.ip`); sin ellos, la acción es del sistema. Además, los registros
 * de auditoría no se pueden modificar ni borrar.
 */
export class AgregarTriggersDeAuditoria1794662800000 implements MigrationInterface {
  name = 'AgregarTriggersDeAuditoria1794662800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const nombre of TIPOS_DE_ACCION) {
      await queryRunner.query(
        `INSERT INTO "tipo_accion_auditoria" ("nombre") VALUES ($1) ON CONFLICT ("nombre") DO NOTHING`,
        [nombre],
      );
    }

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION sweetvg_auditar_cambios() RETURNS trigger
      LANGUAGE plpgsql AS $$
      DECLARE
        anterior jsonb;
        nuevo jsonb;
        ignorados text[] := COALESCE(string_to_array(NULLIF(TG_ARGV[1], ''), ','), '{}');
        protegidos text[] := COALESCE(string_to_array(NULLIF(TG_ARGV[2], ''), ','), '{}');
        campos text[];
        campo text;
        tipo text;
        nueva_auditoria uuid;
      BEGIN
        IF TG_OP = 'INSERT' THEN
          nuevo := to_jsonb(NEW);
          tipo := 'Alta';
          SELECT array_agg(clave ORDER BY clave) INTO campos
            FROM jsonb_object_keys(nuevo) AS clave
            WHERE clave <> 'id' AND nuevo -> clave <> 'null'::jsonb
              AND NOT (clave = ANY (ignorados));
        ELSIF TG_OP = 'UPDATE' THEN
          anterior := to_jsonb(OLD);
          nuevo := to_jsonb(NEW);
          tipo := 'Modificacion';
          SELECT array_agg(clave ORDER BY clave) INTO campos
            FROM jsonb_object_keys(nuevo) AS clave
            WHERE anterior -> clave IS DISTINCT FROM nuevo -> clave
              AND NOT (clave = ANY (ignorados));
          -- Si solo cambiaron columnas que no se registran, no hay nada que auditar.
          IF campos IS NULL THEN
            RETURN NULL;
          END IF;
        ELSE
          anterior := to_jsonb(OLD);
          tipo := 'Baja';
          SELECT array_agg(clave ORDER BY clave) INTO campos
            FROM jsonb_object_keys(anterior) AS clave
            WHERE clave <> 'id' AND anterior -> clave <> 'null'::jsonb
              AND NOT (clave = ANY (ignorados));
        END IF;

        INSERT INTO "auditoria"
          ("fechaHora", "entidadAfectada", "idRegistroAfectado", "direccionIP", "usuarioId", "tipoAccionId")
        VALUES (
          clock_timestamp(),
          TG_ARGV[0],
          COALESCE(nuevo ->> 'id', anterior ->> 'id'),
          NULLIF(current_setting('sweetvg.ip', true), ''),
          NULLIF(current_setting('sweetvg.usuario_id', true), '')::uuid,
          (SELECT "id" FROM "tipo_accion_auditoria" WHERE "nombre" = tipo)
        )
        RETURNING "id" INTO nueva_auditoria;

        IF campos IS NOT NULL THEN
          FOREACH campo IN ARRAY campos LOOP
            INSERT INTO "detalle_auditoria" ("campoModificado", "valorAnterior", "valorNuevo", "auditoriaId")
            VALUES (
              campo,
              CASE
                WHEN anterior ->> campo IS NULL THEN NULL
                WHEN campo = ANY (protegidos) THEN '[protegido]'
                ELSE anterior ->> campo
              END,
              CASE
                WHEN nuevo ->> campo IS NULL THEN NULL
                WHEN campo = ANY (protegidos) THEN '[protegido]'
                ELSE nuevo ->> campo
              END,
              nueva_auditoria
            );
          END LOOP;
        END IF;
        RETURN NULL;
      END;
      $$;
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION sweetvg_auditoria_inmutable() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        -- Única excepción: si se elimina un usuario, sus acciones quedan sin usuario (ON DELETE SET NULL).
        IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'auditoria' THEN
          IF NEW."usuarioId" IS NULL AND OLD."usuarioId" IS NOT NULL
             AND (to_jsonb(NEW) - 'usuarioId') = (to_jsonb(OLD) - 'usuarioId') THEN
            RETURN NEW;
          END IF;
        END IF;
        RAISE EXCEPTION 'Los registros de auditoría no se pueden modificar ni eliminar.';
      END;
      $$;
    `);
    for (const tabla of ['auditoria', 'detalle_auditoria']) {
      await queryRunner.query(
        `CREATE TRIGGER "${tabla}_inmutable" BEFORE UPDATE OR DELETE ON "${tabla}" FOR EACH ROW EXECUTE FUNCTION sweetvg_auditoria_inmutable()`,
      );
      await queryRunner.query(
        `CREATE TRIGGER "${tabla}_sin_vaciar" BEFORE TRUNCATE ON "${tabla}" FOR EACH STATEMENT EXECUTE FUNCTION sweetvg_auditoria_inmutable()`,
      );
    }

    for (const [tabla, entidad, ignorados, protegidos] of TABLAS_AUDITADAS) {
      await queryRunner.query(
        `CREATE TRIGGER "auditar_${tabla}" AFTER INSERT OR UPDATE OR DELETE ON "${tabla}" ` +
          `FOR EACH ROW EXECUTE FUNCTION sweetvg_auditar_cambios('${entidad}', '${ignorados.join(',')}', '${protegidos.join(',')}')`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const [tabla] of TABLAS_AUDITADAS) {
      await queryRunner.query(
        `DROP TRIGGER IF EXISTS "auditar_${tabla}" ON "${tabla}"`,
      );
    }
    for (const tabla of ['auditoria', 'detalle_auditoria']) {
      await queryRunner.query(
        `DROP TRIGGER IF EXISTS "${tabla}_inmutable" ON "${tabla}"`,
      );
      await queryRunner.query(
        `DROP TRIGGER IF EXISTS "${tabla}_sin_vaciar" ON "${tabla}"`,
      );
    }
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS sweetvg_auditoria_inmutable()`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS sweetvg_auditar_cambios()`,
    );
  }
}
