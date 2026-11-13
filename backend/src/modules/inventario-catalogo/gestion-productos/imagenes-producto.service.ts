import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import {
  type ArchivoSubido,
  detectarImagen,
} from '../../../common/utils/imagenes';
import { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import { ProductosService } from '../productos/productos.service';

/** Hasta cuántas imágenes tiene un producto y cuánto pesa cada una como máximo. */
export const MAXIMO_IMAGENES = 5;
const TAMANO_MAXIMO_BYTES = 5 * 1024 * 1024;

export interface ImagenDeProducto {
  ruta: string;
  /** Dirección para mostrarla (firmada y con vencimiento si está en el almacenamiento). */
  url: string;
}

/**
 * Las imágenes de un producto. Las que se suben desde el panel van al almacenamiento externo; las
 * que empiezan con `/` son archivos del propio sitio (las del catálogo de ejemplo).
 */
@Injectable()
export class ImagenesProductoService {
  private readonly logger = new Logger(ImagenesProductoService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly productos: ProductosService,
    private readonly almacenamiento: AlmacenamientoService,
  ) {}

  /** Direcciones para mostrar las imágenes. Si una no se puede firmar, se omite (no rompe la pantalla). */
  async paraMostrar(rutas: string[]): Promise<ImagenDeProducto[]> {
    const imagenes = await Promise.all(
      rutas.map(async (ruta) => {
        if (ruta.startsWith('/')) return { ruta, url: ruta };
        try {
          return { ruta, url: await this.almacenamiento.urlFirmada(ruta) };
        } catch {
          this.logger.warn(`No se pudo firmar la imagen ${ruta}.`);
          return null;
        }
      }),
    );
    return imagenes.filter((i) => i !== null);
  }

  async agregar(
    productoId: string,
    archivo: ArchivoSubido | undefined,
  ): Promise<void> {
    if (!archivo || archivo.size === 0) {
      throw new ErrorDeCampo('imagen', 'Elegí una imagen.');
    }
    if (archivo.size > TAMANO_MAXIMO_BYTES) {
      throw new ErrorDeCampo(
        'imagen',
        'La imagen supera los 5 MB. Elegí una más liviana.',
      );
    }
    const tipo = detectarImagen(archivo.buffer);
    if (!tipo) {
      throw new ErrorDeCampo(
        'imagen',
        'Solo se aceptan imágenes en formato JPG, PNG o WebP.',
      );
    }
    const producto = await this.productos.cargarCompleto(productoId);
    if (!producto) {
      throw new ErrorDeNegocio(
        'No encontramos el producto.',
        404,
        'NO_ENCONTRADO',
      );
    }
    if (producto.imagenes.length >= MAXIMO_IMAGENES) {
      throw new ErrorDeCampo(
        'imagen',
        `El producto ya tiene ${MAXIMO_IMAGENES} imágenes. Quitá una para agregar otra.`,
      );
    }
    // El nombre lo pone el servidor: el que trae el archivo no se usa para nada.
    const ruta = `productos/${productoId}/${randomUUID()}.${tipo.extension}`;
    await this.almacenamiento.guardar(ruta, archivo.buffer, tipo.tipoContenido);
    await this.dataSource.transaction(async (manager) => {
      const bloqueado = await this.productos.bloquear(manager, productoId);
      await this.productos.guardarProducto(manager, {
        id: productoId,
        imagenes: [...(bloqueado?.imagenes ?? []), ruta],
      });
    });
  }

  async quitar(productoId: string, ruta: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const producto = await this.productos.bloquear(manager, productoId);
      if (!producto) {
        throw new ErrorDeNegocio(
          'No encontramos el producto.',
          404,
          'NO_ENCONTRADO',
        );
      }
      if (!producto.imagenes.includes(ruta)) {
        throw new ErrorDeNegocio(
          'Esa imagen no es de este producto.',
          404,
          'NO_ENCONTRADO',
        );
      }
      await this.productos.guardarProducto(manager, {
        id: productoId,
        imagenes: producto.imagenes.filter((r) => r !== ruta),
      });
    });
    if (!ruta.startsWith('/')) {
      // Si no se pudo borrar del almacenamiento, el producto igual ya no la muestra.
      await this.almacenamiento
        .eliminar([ruta])
        .catch(() =>
          this.logger.warn(
            `No se pudo borrar la imagen ${ruta} del almacenamiento.`,
          ),
        );
    }
  }
}
