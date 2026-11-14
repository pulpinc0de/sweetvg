import { Injectable, Logger } from '@nestjs/common';
import { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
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
  private readonly logger = new Logger(CatalogoPublicoService.name);

  constructor(
    private readonly productos: ProductosService,
    private readonly stockVidriera: StockVidrieraService,
    private readonly almacenamiento: AlmacenamientoService,
  ) {}

  /**
   * Catálogo que ve cualquier visitante. Los productos sin stock se muestran igual, marcados
   * como no disponibles. Una presentación está disponible si el stock alcanza para sus
   * unidades (con 3 porciones, "Porción" sí y "Entera" de 8 no).
   */
  async consultar(
    filtros: ConsultarCatalogoDto,
    conPrecios = true,
  ): Promise<RespuestaCatalogo> {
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
        this.armarProducto(
          producto,
          unidades.get(producto.id) ?? 0,
          conPrecios,
        ),
      );
      categorias.set(categoria.id, categoria);
    }

    // Las imágenes subidas desde el panel están en el almacenamiento: se muestran con una
    // dirección firmada. Las que empiezan con "/" son archivos del propio sitio.
    await Promise.all(
      [...categorias.values()]
        .flatMap((c) => c.productos)
        .map(async (producto) => {
          producto.imagenes = await this.direcciones(producto.imagenes);
        }),
    );

    return {
      conPrecios,
      categorias: [...categorias.values()],
      categoriasDisponibles: [...categoriasDisponibles].map(([id, nombre]) => ({
        id,
        nombre,
      })),
    };
  }

  /** Si una imagen no se puede firmar, se omite: el catálogo se sigue viendo. */
  private async direcciones(rutas: string[]): Promise<string[]> {
    const urls = await Promise.all(
      rutas.map(async (ruta) => {
        if (ruta.startsWith('/')) return ruta;
        try {
          return await this.almacenamiento.urlFirmada(ruta);
        } catch {
          this.logger.warn(`No se pudo firmar la imagen ${ruta}.`);
          return null;
        }
      }),
    );
    return urls.filter((u) => u !== null);
  }

  private armarProducto(
    producto: Producto,
    unidadesDisponibles: number,
    conPrecios: boolean,
  ): ProductoCatalogo {
    const presentaciones = producto.modalidades.map((modalidad) => ({
      id: modalidad.id,
      nombre: modalidad.nombre,
      precio: conPrecios ? modalidad.precioVenta : null,
      disponible: conPrecios
        ? unidadesDisponibles >= modalidad.unidadesBase
        : null,
    }));
    return {
      id: producto.id,
      nombre: producto.nombre,
      descripcion: producto.descripcion,
      imagenes: producto.imagenes,
      disponible: conPrecios ? presentaciones.some((p) => p.disponible) : null,
      presentaciones,
    };
  }
}
