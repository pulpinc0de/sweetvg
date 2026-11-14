import { Injectable } from '@nestjs/common';
import { ProductosService } from '../productos/productos.service';
import type { ConsultarExistenciasVidrieraDto } from './dto/consultar-existencias-vidriera.dto';
import { StockVidrieraService } from './stock-vidriera.service';

/** Una fila de la pestaña "Productos Terminados" de Existencias. */
export interface ExistenciaProducto {
  id: string;
  nombre: string;
  categoria: string;
  /** Caja o pack: su stock es cuántos se pueden armar con sus componentes. */
  esCompuesto: boolean;
  unidadBase: string;
  /** Unidades base disponibles. */
  stock: number;
  /** El stock expresado en presentaciones, de la más grande a la más chica (por ejemplo, 2 enteras y 2 porciones). */
  desglose: { presentacion: string; cantidad: number }[];
  /** Rojo sin stock, verde con stock. */
  semaforo: 'Rojo' | 'Verde';
}

/**
 * Reparte las unidades base entre las presentaciones, empezando por la más grande: 18 porciones
 * con "Entera" (8) y "Porción" (1) son 2 enteras y 2 porciones.
 */
export function desglosarStock(
  stock: number,
  presentaciones: { nombre: string; unidadesBase: number }[],
): { presentacion: string; cantidad: number }[] {
  let resto = stock;
  const desglose: { presentacion: string; cantidad: number }[] = [];
  for (const p of [...presentaciones].sort(
    (a, b) => b.unidadesBase - a.unidadesBase,
  )) {
    const cantidad = Math.floor(resto / p.unidadesBase);
    if (cantidad > 0) {
      desglose.push({ presentacion: p.nombre, cantidad });
      resto -= cantidad * p.unidadesBase;
    }
  }
  return desglose;
}

/** Consultar Existencias, pestaña "Productos Terminados": el stock de la vidriera. */
@Injectable()
export class ExistenciasVidrieraService {
  constructor(
    private readonly productos: ProductosService,
    private readonly stock: StockVidrieraService,
  ) {}

  /** Los productos activos de vidriera: primero los que no tienen stock y después el resto, por nombre. */
  async consultar(
    filtros: ConsultarExistenciasVidrieraDto,
  ): Promise<ExistenciaProducto[]> {
    const texto = filtros.busqueda?.toLocaleLowerCase('es');
    const productos = (await this.productos.listarActivosDeVidriera()).filter(
      (p) => !texto || p.nombre.toLocaleLowerCase('es').includes(texto),
    );
    const disponibles = await this.stock.unidadesDisponibles(productos);
    return productos
      .map((producto): ExistenciaProducto => {
        const stock = disponibles.get(producto.id) ?? 0;
        return {
          id: producto.id,
          nombre: producto.nombre,
          categoria: producto.categoria.nombre,
          esCompuesto: producto.componentes.length > 0,
          unidadBase: producto.unidadBase,
          stock,
          desglose: desglosarStock(stock, producto.modalidades),
          semaforo: stock > 0 ? 'Verde' : 'Rojo',
        };
      })
      .filter((e) => !filtros.semaforo || e.semaforo === filtros.semaforo)
      .sort(
        (a, b) =>
          Number(b.semaforo === 'Rojo') - Number(a.semaforo === 'Rojo') ||
          a.nombre.localeCompare(b.nombre, 'es'),
      );
  }
}
