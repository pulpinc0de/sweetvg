import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { Cubierta } from '../../pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';
import {
  ETIQUETAS_CUBIERTA,
  PRESENTACION_POR_KILO,
  PRODUCTO_DE_CUBIERTA,
} from '../../pedidos-produccion/solicitudes-negocio/solicitudes.opciones';
import { MotivoPrecioProducto } from '../precios/entities/historial-precio-producto.entity';
import { PreciosService } from '../precios/precios.service';
import { ProductosService } from '../productos/productos.service';

/** El precio por kilo de una cubierta de torta personalizada. */
export interface PrecioDeCubierta {
  cubierta: Cubierta;
  etiqueta: string;
  /** `null` si la cubierta no está cargada en el catálogo. */
  precioPorKilo: number | null;
}

/**
 * Precio por kilo de las cubiertas de la torta personalizada (crema y pasta de azúcar). Cada
 * cubierta es un producto del catálogo con la presentación "Kilo"; como no se vende en vidriera ni
 * como mesa dulce, su precio se administra acá y no desde la ficha de producto. No tiene receta,
 * así que el historial guarda el precio sin costo.
 */
@Injectable()
export class CubiertasService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly productos: ProductosService,
    private readonly precios: PreciosService,
  ) {}

  async listar(): Promise<PrecioDeCubierta[]> {
    const precios: PrecioDeCubierta[] = [];
    for (const cubierta of Object.values(Cubierta)) {
      const presentacion = await this.productos.buscarPresentacionPorNombre(
        PRODUCTO_DE_CUBIERTA[cubierta],
        PRESENTACION_POR_KILO,
      );
      precios.push({
        cubierta,
        etiqueta: ETIQUETAS_CUBIERTA[cubierta],
        precioPorKilo: presentacion?.precioVenta ?? null,
      });
    }
    return precios;
  }

  async cambiarPrecio(
    cubierta: Cubierta,
    precioPorKilo: number,
    usuarioId: string,
  ): Promise<PrecioDeCubierta[]> {
    const presentacion = await this.productos.buscarPresentacionPorNombre(
      PRODUCTO_DE_CUBIERTA[cubierta],
      PRESENTACION_POR_KILO,
    );
    if (!presentacion) {
      throw new ErrorDeNegocio(
        `La cubierta de ${ETIQUETAS_CUBIERTA[cubierta].toLowerCase()} no está cargada en el catálogo.`,
        404,
        'NO_ENCONTRADO',
      );
    }
    if (presentacion.precioVenta !== precioPorKilo) {
      await this.dataSource.transaction(async (manager) => {
        await this.productos.guardarPresentacion(manager, {
          id: presentacion.id,
          precioVenta: precioPorKilo,
        });
        await this.precios.registrarPresentacion(
          manager,
          {
            modalidad: presentacion,
            costoTotal: null,
            precioVenta: precioPorKilo,
            motivo: MotivoPrecioProducto.AjustePrecio,
            usuarioId,
          },
          new Date(),
        );
      });
    }
    return this.listar();
  }
}
