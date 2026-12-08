import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import { GestionProductosService } from '../../modules/inventario-catalogo/gestion-productos/gestion-productos.service';

/** Desde cuándo rige el costo inicial: así las ventas de prueba anteriores también lo tienen. */
const VIGENTE_DESDE = new Date('2026-01-01T00:00:00-03:00');

/**
 * Carga el historial de costo inicial de las presentaciones del seed, que nacen sin historial.
 * El costo se calcula con el mismo servicio que usa el alta de productos, por eso levanta la
 * aplicación (sin servidor HTTP). Es idempotente: no toca lo que ya tiene historial.
 */
export async function cargarCostosIniciales(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const cargadas = await app
      .get(GestionProductosService)
      .registrarCostosIniciales(VIGENTE_DESDE);
    console.log(
      `Costos iniciales: ${cargadas} presentaciones cargadas en el historial.`,
    );
  } finally {
    await app.close();
  }
}
