import { EstadoStockReporte } from './dto/respuesta-reporte-stock.dto';

/**
 * Estado del stock de un insumo en el reporte: agotado sin stock, crítico por debajo del mínimo
 * y normal en el resto de los casos (también si no tiene mínimo configurado).
 */
export function estadoDelStock(
  stockActual: number,
  stockMinimo: number | null,
): EstadoStockReporte {
  if (stockActual <= 0) return EstadoStockReporte.Agotado;
  if (stockMinimo !== null && stockActual < stockMinimo) {
    return EstadoStockReporte.Critico;
  }
  return EstadoStockReporte.Normal;
}

/** Primero lo que necesita atención: agotados, después críticos y al final los normales. */
export const PRIORIDAD_ESTADO_STOCK: Record<EstadoStockReporte, number> = {
  [EstadoStockReporte.Agotado]: 0,
  [EstadoStockReporte.Critico]: 1,
  [EstadoStockReporte.Normal]: 2,
};
