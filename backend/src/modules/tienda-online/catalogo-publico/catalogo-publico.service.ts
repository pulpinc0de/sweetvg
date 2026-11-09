import { Injectable } from '@nestjs/common';
import {
  Producto,
  TipoProducto,
} from '../../inventario-catalogo/productos/entities/producto.entity';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import type { ConsultarCatalogoDto } from './dto/consultar-catalogo.dto';
import type {
  CategoriaCatalogo,
  ProductoCatalogo,
  RespuestaCatalogo,
} from './dto/respuesta-catalogo.dto';

/** Minúsculas y sin tildes, para que "porcion" encuentre "Porción". */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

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
export class CatalogoPublicoService {
  constructor(
    private readonly productos: ProductosService,
    private readonly stockVidriera: StockVidrieraService,
  ) {}

  /**
   * Catálogo que ve cualquier visitante. Los productos sin stock se muestran igual, marcados
   * como no disponibles. Una presentación está disponible si el stock alcanza para sus
   * unidades (con 3 porciones, "Porción" sí y "Entera" de 8 no).
   */
  async consultar(filtros: ConsultarCatalogoDto): Promise<RespuestaCatalogo> {
    const productos = await this.productos.listarActivosDeVidriera();
    const stock = await this.stockVidriera.cantidadesPorProducto(
      idsConStock(productos),
    );

    const categoriasDisponibles = new Map<string, string>();
    for (const producto of productos) {
      categoriasDisponibles.set(
        producto.categoria.id,
        producto.categoria.nombre,
      );
    }

    const texto = normalizar(filtros.busqueda ?? '');
    const categorias = new Map<string, CategoriaCatalogo>();
    for (const producto of productos) {
      if (
        filtros.categoriaId &&
        producto.categoria.id !== filtros.categoriaId
      ) {
        continue;
      }
      const buscable = normalizar(
        `${producto.nombre} ${producto.descripcion ?? ''}`,
      );
      if (texto && !buscable.includes(texto)) continue;

      const categoria = categorias.get(producto.categoria.id) ?? {
        id: producto.categoria.id,
        nombre: producto.categoria.nombre,
        descripcion: producto.categoria.descripcion,
        productos: [],
      };
      categoria.productos.push(this.armarProducto(producto, stock));
      categorias.set(categoria.id, categoria);
    }

    return {
      categorias: [...categorias.values()],
      categoriasDisponibles: [...categoriasDisponibles].map(([id, nombre]) => ({
        id,
        nombre,
      })),
    };
  }

  private armarProducto(
    producto: Producto,
    stock: Map<string, number>,
  ): ProductoCatalogo {
    const unidades = existencias(producto, stock);
    const presentaciones = producto.modalidades.map((modalidad) => ({
      id: modalidad.id,
      nombre: modalidad.nombre,
      precio: modalidad.precioVenta,
      disponible: unidades >= modalidad.unidadesBase,
    }));
    return {
      id: producto.id,
      nombre: producto.nombre,
      descripcion: producto.descripcion,
      imagenes: producto.imagenes,
      disponible: presentaciones.some((p) => p.disponible),
      presentaciones,
    };
  }
}
