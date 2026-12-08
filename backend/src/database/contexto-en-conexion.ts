import type { DataSource } from 'typeorm';
import { contextoDeAuditoria } from '../common/auditoria/contexto-auditoria';

/** Lo que leen los triggers de auditoría (`sweetvg_auditar_cambios`). */
const SQL_CONTEXTO =
  "SELECT set_config('sweetvg.usuario_id', $1, false), set_config('sweetvg.ip', $2, false)";

interface ConexionPg {
  query(sql: string, parametros: unknown[]): Promise<unknown>;
}

interface RunnerConConexion {
  databaseConnection?: unknown;
  databaseConnectionPromise?: Promise<ConexionPg>;
  connect: (this: RunnerConConexion) => Promise<ConexionPg>;
}

/**
 * Cada vez que la aplicación toma una conexión de la base, le informa quién hace el pedido en curso
 * y su IP (o nada, en las tareas automáticas). Se hace al tomar la conexión, y no al empezar cada
 * transacción, porque muchas escrituras no usan transacción: así ninguna queda sin usuario. Como se
 * informa siempre (aunque sea vacío), una conexión reutilizada nunca arrastra el usuario anterior.
 */
export function informarContextoEnCadaConexion(dataSource: DataSource): void {
  const ejemplo =
    dataSource.createQueryRunner() as unknown as RunnerConConexion;
  const prototipo = Object.getPrototypeOf(ejemplo) as RunnerConConexion & {
    __contextoDeAuditoria?: true;
  };
  void (ejemplo as unknown as { release(): Promise<void> }).release();
  if (prototipo.__contextoDeAuditoria) return;
  prototipo.__contextoDeAuditoria = true;

  const conectar = prototipo.connect;
  prototipo.connect = function (this: RunnerConConexion) {
    if (this.databaseConnection || this.databaseConnectionPromise) {
      return conectar.call(this);
    }
    const contexto = contextoDeAuditoria();
    const conexion = conectar.call(this).then(async (pg) => {
      await pg.query(SQL_CONTEXTO, [
        contexto?.usuarioId ?? '',
        contexto?.ip ?? '',
      ]);
      return pg;
    });
    this.databaseConnectionPromise = conexion;
    return conexion;
  };
}
