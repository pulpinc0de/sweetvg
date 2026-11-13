import { restarCantidades } from '../../../inventario-catalogo/insumos/cantidades';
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
  /** Insumos bajo el mínimo que no se pueden pedir, con el motivo: "Harina: no tiene proveedor principal". */
  sinPedir: string[];
}

/**
 * Algoritmo de MI-02: de los insumos que siguen por debajo de su mínimo, calcula cuánto reponer
 * (stock máximo menos stock actual) y los agrupa por proveedor principal. Los que no tienen un
 * proveedor principal activo quedan aparte, para avisar.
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
    const proveedor = insumo.proveedorPrincipal;
    if (!proveedor) {
      sinPedir.push(`${insumo.nombre}: no tiene proveedor principal`);
      continue;
    }
    if (!proveedor.activo) {
      sinPedir.push(
        `${insumo.nombre}: su proveedor principal, ${proveedor.nombre}, está dado de baja`,
      );
      continue;
    }
    const pedido = porProveedor.get(proveedor.id) ?? { proveedor, items: [] };
    pedido.items.push({
      insumo,
      cantidad: restarCantidades(insumo.stockMaximo, actual),
    });
    porProveedor.set(proveedor.id, pedido);
  }
  return { pedidos: [...porProveedor.values()], sinPedir };
}
