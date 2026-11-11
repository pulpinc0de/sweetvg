import { Injectable } from '@nestjs/common';
import { Producto } from '../../inventario-catalogo/productos/entities/producto.entity';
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
    const unidades = await this.stockVidriera.unidadesDisponibles(productos);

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
      categoria.productos.push(
        this.armarProducto(producto, unidades.get(producto.id) ?? 0),
      );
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
    unidadesDisponibles: number,
  ): ProductoCatalogo {
    const presentaciones = producto.modalidades.map((modalidad) => ({
      id: modalidad.id,
      nombre: modalidad.nombre,
      precio: modalidad.precioVenta,
      disponible: unidadesDisponibles >= modalidad.unidadesBase,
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
