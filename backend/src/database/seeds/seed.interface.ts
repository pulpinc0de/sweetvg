import { DataSource } from 'typeorm';

/**
 * Un seed carga datos iniciales o de ejemplo.
 * Debe ser idempotente: poder correrse varias veces sin duplicar datos.
 */
export interface Seed {
  nombre: string;
  ejecutar(dataSource: DataSource): Promise<void>;
}
