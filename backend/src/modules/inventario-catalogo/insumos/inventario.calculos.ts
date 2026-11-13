import { Semaforo } from './dto/consultar-existencias.dto';
import type { SituacionLote } from './dto/respuesta-insumo.dto';

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Días de `desde` a `hasta` (fechas `AAAA-MM-DD`); negativo si `hasta` es anterior. */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round(
    (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) /
      MS_POR_DIA,
  );
}

/**
 * Cómo está un lote según su vencimiento: vencido si la fecha ya pasó (vence el mismo día que
 * figura, al terminar), por vencer si cae dentro de los días de alerta, vigente si no.
 */
export function situacionDelLote(
  fechaVencimiento: string | null,
  hoy: string,
  diasAlerta: number,
): { situacion: SituacionLote; diasParaVencer: number | null } {
  if (fechaVencimiento === null) {
    return { situacion: 'Vigente', diasParaVencer: null };
  }
  const dias = diasEntre(hoy, fechaVencimiento);
  if (dias < 0) return { situacion: 'Vencido', diasParaVencer: dias };
  if (dias <= diasAlerta)
    return { situacion: 'PorVencer', diasParaVencer: dias };
  return { situacion: 'Vigente', diasParaVencer: dias };
}

/** Por cuánto tiene que superar el stock al mínimo para estar en verde. */
const MARGEN_VERDE = 1.2;

/**
 * Semáforo del stock: rojo por debajo del mínimo, amarillo entre el mínimo y un 20 % más, verde
 * por encima. Sin mínimo configurado no hay color.
 */
export function semaforoDelStock(
  stockActual: number,
  stockMinimo: number | null,
): Semaforo {
  if (stockMinimo === null) return Semaforo.SinUmbral;
  if (stockActual < stockMinimo) return Semaforo.Rojo;
  if (stockActual <= stockMinimo * MARGEN_VERDE) return Semaforo.Amarillo;
  return Semaforo.Verde;
}

/**
 * Si el stock cruzó el mínimo hacia abajo con este movimiento (estaba en el mínimo o por encima
 * y quedó por debajo). Es lo que dispara el aviso y la solicitud de cotización: mientras siga por
 * debajo, nuevas salidas no vuelven a dispararlo.
 */
export function cruzoElMinimo(
  antes: number,
  despues: number,
  stockMinimo: number | null,
): boolean {
  return stockMinimo !== null && antes >= stockMinimo && despues < stockMinimo;
}

/**
 * Al cambiar el mínimo con el mismo stock: cuenta como cruce si el stock no estaba por debajo
 * del mínimo anterior (o no tenía) y sí queda por debajo del nuevo.
 */
export function quedoBajoElNuevoMinimo(
  stock: number,
  minimoAnterior: number | null,
  minimoNuevo: number | null,
): boolean {
  return (
    minimoNuevo !== null &&
    stock < minimoNuevo &&
    (minimoAnterior === null || stock >= minimoAnterior)
  );
}
