import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Producto, TipoProducto } from '../productos/entities/producto.entity';
import { StockVidriera } from './entities/stock-vidriera.entity';

/**
 * Cuántas unidades base de un producto hay para vender.
 * - Elaborado: lo que figura en el stock de la vidriera (cero si nunca se registró).
 * - Caja o pack: cuántos se pueden armar con el stock de sus componentes. Un componente
 *   inactivo no se puede usar, así que cuenta como cero. No se mira dentro de los componentes.
 */
function existencias(producto: Producto, stock: Map<string, number>): number {
  if (producto.tipoProducto === TipoProducto.Elaborado) {
    return stock.get(producto.id) ?? 0;
  }
  if (producto.componentes.length === 0) return 0;
  return Math.min(
    ...producto.componentes.map((c) =>
      c.componente.activo
        ? Math.floor((stock.get(c.componente.id) ?? 0) / c.cantidad)
        : 0,
    ),
  );
}

/** Productos cuyo stock hay que leer: los elaborados y los componentes de cajas y packs. */
function idsConStock(productos: Producto[]): string[] {
  const ids = new Set<string>();
  for (const producto of productos) {
    if (producto.tipoProducto === TipoProducto.Elaborado) {
      ids.add(producto.id);
    } else {
      producto.componentes.forEach((c) => ids.add(c.componente.id));
    }
  }
  return [...ids];
}

@Injectable()
export class StockVidrieraService {
  constructor(
    @InjectRepository(StockVidriera)
    private readonly stock: Repository<StockVidriera>,
  ) {}

  /**
   * Unidades base disponibles de cada producto dado. Los productos compuestos deben venir con
   * sus componentes cargados. Quien consulta decide qué hacer con un producto sin stock (cero).
   */
  async unidadesDisponibles(
    productos: Producto[],
  ): Promise<Map<string, number>> {
    const stock = await this.cantidadesPorProducto(idsConStock(productos));
    return new Map(productos.map((p) => [p.id, existencias(p, stock)]));
  }

  /** Los productos que nunca tuvieron stock registrado no figuran en el resultado. */
  private async cantidadesPorProducto(
    productoIds: string[],
  ): Promise<Map<string, number>> {
    if (productoIds.length === 0) return new Map();
    const filas = await this.stock.find({
      where: { productoId: In(productoIds) },
      select: { productoId: true, cantidadDisponible: true },
    });
    return new Map(filas.map((f) => [f.productoId, f.cantidadDisponible]));
  }
}
