import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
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

/** Lo que se vendió de un producto, en su unidad base. */
export interface Consumo {
  /** Los productos compuestos deben venir con sus componentes cargados. */
  producto: Producto;
  unidades: number;
}

/** Un producto cuyo stock no alcanzó para lo que se vendió. */
export interface Faltante {
  productoId: string;
  necesarias: number;
  disponibles: number;
}

/** Unidades base por producto con stock propio: una caja o un pack se reparte en sus componentes. */
function unidadesPorProducto(consumos: Consumo[]): Map<string, number> {
  const necesarias = new Map<string, number>();
  const sumar = (id: string, unidades: number) =>
    necesarias.set(id, (necesarias.get(id) ?? 0) + unidades);
  for (const { producto, unidades } of consumos) {
    if (producto.tipoProducto === TipoProducto.Elaborado) {
      sumar(producto.id, unidades);
    } else {
      producto.componentes.forEach((c) =>
        sumar(c.componente.id, unidades * c.cantidad),
      );
    }
  }
  return necesarias;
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

  /**
   * Qué productos no tienen stock suficiente para lo pedido, sin descontar nada. Sirve para
   * avisar antes de confirmar; al confirmar, `descontar` vuelve a controlar con la fila bloqueada.
   */
  async verificar(consumos: Consumo[]): Promise<Faltante[]> {
    const necesarias = unidadesPorProducto(consumos);
    const stock = await this.cantidadesPorProducto([...necesarias.keys()]);
    const faltantes: Faltante[] = [];
    for (const [productoId, cantidad] of necesarias) {
      const disponibles = stock.get(productoId) ?? 0;
      if (disponibles < cantidad) {
        faltantes.push({ productoId, necesarias: cantidad, disponibles });
      }
    }
    return faltantes;
  }

  /**
   * Descuenta lo vendido dentro de la transacción en curso. Una caja o un pack descuenta el stock
   * de sus componentes. El stock nunca queda en negativo: si no alcanza, queda en cero y el
   * faltante se devuelve para que quien llama lo informe.
   */
  async descontar(
    manager: EntityManager,
    consumos: Consumo[],
  ): Promise<Faltante[]> {
    const necesarias = unidadesPorProducto(consumos);
    if (necesarias.size === 0) return [];

    const repositorio = manager.getRepository(StockVidriera);
    const filas = await repositorio.find({
      where: { productoId: In([...necesarias.keys()]) },
      lock: { mode: 'pessimistic_write' },
    });
    const faltantes: Faltante[] = [];
    const ahora = new Date();
    for (const [productoId, cantidad] of necesarias) {
      const fila = filas.find((f) => f.productoId === productoId);
      const disponibles = fila?.cantidadDisponible ?? 0;
      if (disponibles < cantidad) {
        faltantes.push({ productoId, necesarias: cantidad, disponibles });
      }
      if (fila) {
        fila.cantidadDisponible = Math.max(0, disponibles - cantidad);
        fila.fechaUltimaActualizacion = ahora;
        await repositorio.save(fila);
      }
    }
    return faltantes;
  }

  /**
   * Devuelve a la vidriera lo que se había vendido (por ejemplo, al anular una venta), dentro de
   * la transacción en curso. Una caja o un pack devuelve sus componentes.
   */
  async reponer(manager: EntityManager, consumos: Consumo[]): Promise<void> {
    const necesarias = unidadesPorProducto(consumos);
    if (necesarias.size === 0) return;
    const repositorio = manager.getRepository(StockVidriera);
    const filas = await repositorio.find({
      where: { productoId: In([...necesarias.keys()]) },
      lock: { mode: 'pessimistic_write' },
    });
    const ahora = new Date();
    for (const [productoId, cantidad] of necesarias) {
      const fila =
        filas.find((f) => f.productoId === productoId) ??
        repositorio.create({ productoId, cantidadDisponible: 0 });
      fila.cantidadDisponible += cantidad;
      fila.fechaUltimaActualizacion = ahora;
      await repositorio.save(fila);
    }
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
