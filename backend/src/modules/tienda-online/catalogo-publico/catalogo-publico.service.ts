import { Injectable, Logger } from '@nestjs/common';
import { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import { Producto } from '../../inventario-catalogo/productos/entities/producto.entity';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import { CarritoService } from '../carrito/carrito.service';
import { VentasService } from '../../punto-venta/ventas/ventas.service';
import type { ConsultarCatalogoDto } from './dto/consultar-catalogo.dto';
import type {
  CategoriaCatalogo,
  ProductoCatalogo,
  RespuestaCatalogo,
  RespuestaFavoritos,
  RespuestaMasVendidos,
} from './dto/respuesta-catalogo.dto';

/** Minúsculas y sin tildes, para que "porcion" encuentre "Porción". */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Cuánto hacia atrás se miran las compras para decir qué es lo más comprado. */
export const DIAS_DE_MAS_VENDIDOS = 90;
/** Cuántos productos se muestran como los más vendidos. */
export const CANTIDAD_DE_MAS_VENDIDOS = 8;
/** Cuántos productos se muestran en "Tus favoritos". */
export const CANTIDAD_DE_FAVORITOS = 4;
/** Las categorías cuyo nombre lleva alguna de estas palabras (Tortas, Mini tortas, Tartas…) son las de los más vendidos. */
const CATEGORIAS_DE_MAS_VENDIDOS = ['torta', 'tarta'];
const MILISEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

@Injectable()
export class CatalogoPublicoService {
  private readonly logger = new Logger(CatalogoPublicoService.name);

  constructor(
    private readonly productos: ProductosService,
    private readonly stockVidriera: StockVidrieraService,
    private readonly almacenamiento: AlmacenamientoService,
    private readonly ventas: VentasService,
    private readonly carrito: CarritoService,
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

  /**
   * Las tortas y tartas de la vidriera que más compró la gente en los últimos 90 días (mostrador
   * y tienda online, sin ventas anuladas). Solo entran las que hoy se venden. Si hay menos de las
   * que se muestran, se completa con las que todavía no se vendieron: la lista no queda vacía.
   */
  async masVendidos(conPrecios = true): Promise<RespuestaMasVendidos> {
    const desde = new Date(
      Date.now() - DIAS_DE_MAS_VENDIDOS * MILISEGUNDOS_POR_DIA,
    );
    const [ranking, productos] = await Promise.all([
      this.ventas.productosMasVendidos(desde),
      this.productos.listarActivosDeVidriera(),
    ]);
    const tortas = productos.filter((p) => {
      const categoria = normalizar(p.categoria.nombre);
      return CATEGORIAS_DE_MAS_VENDIDOS.some((palabra) =>
        categoria.includes(palabra),
      );
    });
    const enVenta = new Map(tortas.map((p) => [p.id, p]));
    const vendidas = ranking
      .map((fila) => enVenta.get(fila.productoId))
      .filter((producto): producto is Producto => producto !== undefined);
    const sinVender = tortas.filter((p) => !vendidas.includes(p));
    return {
      conPrecios,
      productos: await this.presentar(
        [...vendidas, ...sinVender].slice(0, CANTIDAD_DE_MAS_VENDIDOS),
        conPrecios,
      ),
    };
  }

  /**
   * "Tus favoritos": lo que más compró el cliente (que hoy se vende) y, si faltan, productos de la
   * categoría de la que más compra. Un cliente que todavía no compró no tiene favoritos.
   */
  async favoritos(usuarioId: string): Promise<RespuestaFavoritos> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    const [compradas, porCategoria, productos] = await Promise.all([
      this.ventas.unidadesPorProductoDeClientes([cliente.id]),
      this.ventas.unidadesPorCategoriaDeClientes([cliente.id]),
      this.productos.listarActivosDeVidriera(),
    ]);
    const enVenta = new Map(productos.map((p) => [p.id, p]));
    const elegidos = compradas
      .map((fila) => enVenta.get(fila.productoId))
      .filter((producto): producto is Producto => producto !== undefined);

    const favorita = [...porCategoria].sort(
      (a, b) => b.unidades - a.unidades,
    )[0];
    if (favorita) {
      for (const producto of productos) {
        if (
          producto.categoria.id === favorita.categoriaId &&
          !elegidos.includes(producto)
        ) {
          elegidos.push(producto);
        }
      }
    }
    return {
      conPrecios: true,
      productos: await this.presentar(
        elegidos.slice(0, CANTIDAD_DE_FAVORITOS),
        true,
      ),
    };
  }

  private async presentar(
    elegidos: Producto[],
    conPrecios: boolean,
  ): Promise<ProductoCatalogo[]> {
    const unidades = await this.stockVidriera.unidadesDisponibles(elegidos);
    const armados = elegidos.map((producto) =>
      this.armarProducto(producto, unidades.get(producto.id) ?? 0, conPrecios),
    );
    await Promise.all(
      armados.map(async (producto) => {
        producto.imagenes = await this.direcciones(producto.imagenes);
      }),
    );
    return armados;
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
      categoria: producto.categoria.nombre,
      imagenes: producto.imagenes,
      disponible: conPrecios ? presentaciones.some((p) => p.disponible) : null,
      presentaciones,
    };
  }
}
