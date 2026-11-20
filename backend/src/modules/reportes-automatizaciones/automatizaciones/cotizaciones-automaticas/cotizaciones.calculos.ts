import {
  menorCantidad,
  restarCantidades,
} from '../../../inventario-catalogo/insumos/cantidades';
import type { Insumo } from '../../../inventario-catalogo/insumos/entities/insumo.entity';
import type { Proveedor } from '../../../inventario-catalogo/proveedores/entities/proveedor.entity';

/** Un insumo a reponer: lo que falta para llegar a su stock máximo. */
export interface ItemAReponer {
  insumo: Insumo;
  cantidad: number;
}

/** Los insumos que se le piden a un mismo proveedor: una sola solicitud y un solo correo. */
export interface PedidoAProveedor {
  proveedor: Proveedor;
  items: ItemAReponer[];
}

export interface Reposicion {
  pedidos: PedidoAProveedor[];
  /** Insumos bajo el mínimo que no se pueden pedir, con el motivo: "Harina: no tiene proveedores". */
  sinPedir: string[];
}

/**
 * Algoritmo de MI-02: de los insumos que siguen por debajo de su mínimo, calcula cuánto reponer
 * (stock máximo menos stock actual) y se lo pide a cada uno de sus proveedores activos, para
 * comparar precios. Los insumos de un mismo proveedor van en una sola solicitud. Los que no tienen
 * ningún proveedor activo quedan aparte, para avisar.
 */
export function armarReposicion(
  insumos: Insumo[],
  stock: Map<string, number>,
): Reposicion {
  const porProveedor = new Map<string, PedidoAProveedor>();
  const sinPedir: string[] = [];
  for (const insumo of insumos) {
    const actual = stock.get(insumo.id) ?? 0;
    // Entre el aviso y este cálculo pudo entrar un lote: si ya no está bajo, no se pide.
    if (
      insumo.stockMinimo === null ||
      insumo.stockMaximo === null ||
      actual >= insumo.stockMinimo
    ) {
      continue;
    }
    if (insumo.proveedores.length === 0) {
      sinPedir.push(`${insumo.nombre}: no tiene proveedores`);
      continue;
    }
    const activos = insumo.proveedores
      .filter((p) => p.activo)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    if (activos.length === 0) {
      sinPedir.push(`${insumo.nombre}: ninguno de sus proveedores está activo`);
      continue;
    }
    const cantidad = restarCantidades(insumo.stockMaximo, actual);
    for (const proveedor of activos) {
      const pedido = porProveedor.get(proveedor.id) ?? { proveedor, items: [] };
      pedido.items.push({ insumo, cantidad });
      porProveedor.set(proveedor.id, pedido);
    }
  }
  return { pedidos: [...porProveedor.values()], sinPedir };
}

/** Lo que un proveedor cotizó para un insumo, con lo que hace falta para compararlo. */
export interface Oferta {
  detalleId: string;
  precioUnitario: number;
  cantidadOfrecida: number;
  /** El promedio general de sus calificaciones (de 1 a 3); null si todavía no tiene. */
  calificacion: number | null;
  fechaRespuesta: Date;
}

/**
 * A quién se le encarga cada parte de un insumo: primero al de menor precio; si empatan, al de
 * mejor calificación (sin calificar cuenta como la peor) y después al que respondió antes. Si el
 * elegido no cubre todo, el resto pasa al siguiente. Devuelve cuánto se le encarga a cada oferta
 * (solo las que reciben algo).
 */
export function adjudicar(
  cantidadSolicitada: number,
  ofertas: Oferta[],
): Map<string, number> {
  const ordenadas = ofertas
    .filter((o) => o.cantidadOfrecida > 0)
    .sort(
      (a, b) =>
        a.precioUnitario - b.precioUnitario ||
        (b.calificacion ?? 0) - (a.calificacion ?? 0) ||
        a.fechaRespuesta.getTime() - b.fechaRespuesta.getTime(),
    );
  const adjudicado = new Map<string, number>();
  let falta = cantidadSolicitada;
  for (const oferta of ordenadas) {
    if (falta <= 0) break;
    const parte = menorCantidad(falta, oferta.cantidadOfrecida);
    adjudicado.set(oferta.detalleId, parte);
    falta = restarCantidades(falta, parte);
  }
  return adjudicado;
}
