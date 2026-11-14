import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { MotivoPrecioProducto } from '../precios/entities/historial-precio-producto.entity';
import { PreciosService } from '../precios/precios.service';
import type { ModalidadProducto } from '../productos/entities/modalidad-producto.entity';
import { ProductosService } from '../productos/productos.service';
import { CostosProductoService } from './costos-producto.service';
import type { ActualizarPreciosDto } from './dto/actualizar-precios.dto';

/** Una presentación con su precio actual y el que tendría después de la actualización. */
export interface PrecioActualizado {
  producto: string;
  presentacion: string;
  precioActual: number;
  precioNuevo: number;
  costo: number | null;
  /** Margen sobre el costo con el precio nuevo. */
  margenResultante: number | null;
  debajoDelCosto: boolean;
}

export interface VistaPreviaDePrecios {
  porcentaje: number;
  redondeo: number;
  precios: PrecioActualizado[];
}

/** Cuántos productos se leen como máximo (alcanza para el catálogo de una pastelería). */
const MAXIMO_PRODUCTOS = 1000;

/**
 * Redondea al múltiplo configurado más cercano (por ejemplo, de a $100). Con redondeo cero, a
 * centavos.
 */
export function redondearPrecio(precio: number, redondeo: number): number {
  if (redondeo <= 0) return Math.round(precio * 100) / 100;
  return Math.round(precio / redondeo) * redondeo;
}

/**
 * Actualizar Precios por Porcentaje: sube o baja de una vez el precio de venta de todo el
 * catálogo o de una categoría, con vista previa y redondeo. Cada cambio queda en el historial.
 */
@Injectable()
export class ActualizacionPreciosService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly productos: ProductosService,
    private readonly costos: CostosProductoService,
    private readonly precios: PreciosService,
    private readonly configuracion: ConfiguracionService,
  ) {}

  async vistaPrevia(
    datos: ActualizarPreciosDto,
  ): Promise<VistaPreviaDePrecios> {
    return (await this.calcular(datos)).vista;
  }

  async confirmar(
    datos: ActualizarPreciosDto,
    usuarioId: string,
  ): Promise<VistaPreviaDePrecios> {
    const { vista, modalidades } = await this.calcular(datos);
    const momento = new Date();
    await this.dataSource.transaction(async (manager) => {
      for (const [i, precio] of vista.precios.entries()) {
        if (precio.precioNuevo === precio.precioActual) continue;
        const modalidad = modalidades[i];
        await this.productos.guardarPresentacion(manager, {
          id: modalidad.id,
          precioVenta: precio.precioNuevo,
        });
        await this.precios.registrarPresentacion(
          manager,
          {
            modalidad,
            costoTotal: precio.costo,
            precioVenta: precio.precioNuevo,
            motivo: MotivoPrecioProducto.ActualizacionPorcentual,
            usuarioId,
          },
          momento,
        );
      }
    });
    return vista;
  }

  private async calcular(datos: ActualizarPreciosDto): Promise<{
    vista: VistaPreviaDePrecios;
    modalidades: ModalidadProducto[];
  }> {
    if (
      datos.categoriaId &&
      !(await this.productos.buscarCategoria(datos.categoriaId))
    ) {
      throw new ErrorDeCampo('categoriaId', 'Elegí una de las categorías.');
    }
    const { redondeoPrecios } = await this.configuracion.obtener();
    const { filas } = await this.productos.buscarParaGestion({
      categoriaId: datos.categoriaId,
      activo: true,
      pagina: 1,
      limite: MAXIMO_PRODUCTOS,
    });
    const precios: PrecioActualizado[] = [];
    const modalidades: ModalidadProducto[] = [];
    for (const resumen of filas) {
      const producto = await this.productos.cargarCompleto(resumen.id);
      if (!producto) continue;
      const costos = await this.costos.deProductoGuardado(producto);
      for (const modalidad of producto.modalidades.filter((m) => m.activo)) {
        const precioNuevo = redondearPrecio(
          (modalidad.precioVenta * (100 + datos.porcentaje)) / 100,
          redondeoPrecios,
        );
        const costo =
          costos.presentaciones.find((p) => p.id === modalidad.id)?.costo ??
          null;
        precios.push({
          producto: producto.nombre,
          presentacion: modalidad.nombre,
          precioActual: modalidad.precioVenta,
          precioNuevo,
          costo,
          margenResultante:
            costo === null || costo === 0
              ? null
              : Math.round(((precioNuevo - costo) / costo) * 10000) / 100,
          debajoDelCosto: costo !== null && precioNuevo < costo,
        });
        modalidades.push(modalidad);
      }
    }
    if (precios.length === 0) {
      throw new ErrorDeNegocio('No hay productos para actualizar.', 422);
    }
    const sinPrecio = precios.filter((p) => p.precioNuevo <= 0);
    if (sinPrecio.length > 0) {
      throw new ErrorDeNegocio(
        `Con ese porcentaje y el redondeo, quedarían sin precio: ${sinPrecio
          .map((p) => `${p.producto} (${p.presentacion})`)
          .join(', ')}.`,
        422,
      );
    }
    return {
      vista: {
        porcentaje: datos.porcentaje,
        redondeo: redondeoPrecios,
        precios,
      },
      modalidades,
    };
  }
}
