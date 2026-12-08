import { DataSource } from 'typeorm';
import { leerConfiguracion } from '../config/configuracion';
import { crearOpcionesDeConexion } from './opciones-conexion';

/**
 * Conexión usada solo por el CLI de TypeORM (`npm run migration:*`) y por los seeds.
 * Lee `process.env` al importarse (los scripts cargan el .env con `--env-file`),
 * por eso la aplicación NO debe importar este archivo: usa `opciones-conexion.ts`.
 */
export default new DataSource(
  crearOpcionesDeConexion(leerConfiguracion().baseDeDatos),
);
