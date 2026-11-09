import { join } from 'node:path';
import { DataSourceOptions } from 'typeorm';
import { Configuracion } from '../config/configuracion';

/**
 * Opciones de conexión compartidas por la aplicación y por los comandos de migración.
 * `synchronize` está siempre apagado: el esquema solo cambia con migraciones.
 */
export function crearOpcionesDeConexion(
  config: Configuracion['baseDeDatos'],
): DataSourceOptions {
  return {
    type: 'postgres',
    host: config.host,
    port: config.puerto,
    database: config.nombre,
    username: config.usuario,
    password: config.contrasena,
    entities: [
      join(__dirname, '..', 'modules', '**', 'entities', '*.entity.{ts,js}'),
    ],
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    // PostgreSQL 13+ trae gen_random_uuid() de fábrica: no hace falta instalar extensiones.
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    synchronize: false,
  };
}
