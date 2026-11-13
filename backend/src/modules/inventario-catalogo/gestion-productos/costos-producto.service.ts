import { Injectable } from '@nestjs/common';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { InsumosService } from '../insumos/insumos.service';
import { LotesService } from '../insumos/lotes.service';
import {
  type Producto,
  TipoProducto,
} from '../productos/entities/producto.entity';
import { ProductosService } from '../productos/productos.service';
import { factorDeConversion } from '../recetas/conversiones';
import type { Receta } from '../recetas/entities/receta.entity';
import { RecetasService } from '../recetas/recetas.service';
import {
  costearPresentacion,
  costoDeLaTanda,
  type DesgloseCosto,
} from './costos.calculos';
import type { CostosCalculados } from './dto/respuesta-producto.dto';

/** Un insumo de la tanda que se va a costear, en la unidad en que se cargó. */
export interface LineaACostear {
  insumoId: string;
  cantidad: number;
  /** Sigla de la unidad en que se cargó la cantidad. */
  sigla: string;
}

/** Lo que hace falta para costear un producto, venga de un formulario o de la base. */
export interface ProductoACostear {
  tipoProducto: TipoProducto;
  porcentajeGastosIndirectos: number;
  porcentajeMargen: number;
  /** La escala de referencia de un elaborado. */
  referencia: {
    unidadesRinde: number;
    horas: number;
    insumos: LineaACostear[];
  } | null;
  componentes: { productoId: string; cantidad: number }[];
  insumosAdicionales: LineaACostear[];
  presentaciones: {
    id: string | null;
    nombre: string;
    unidadesBase: number;
    precioVenta: number | null;
  }[];
}

/** Hasta cuántos niveles se siguen las cajas que contienen cajas (evita ciclos). */
const PROFUNDIDAD_MAXIMA = 5;

/**
 * Calcula el costo de un producto con el precio vigente de sus insumos (el del último lote),
 * la mano de obra (horas por el valor de la hora configurado) y los indirectos, y con eso el
 * costo, el precio base y el margen real de cada presentación.
 */
@Injectable()
export class CostosProductoService {
  constructor(
    private readonly insumos: InsumosService,
    private readonly lotes: LotesService,
    private readonly productos: ProductosService,
    private readonly recetas: RecetasService,
    private readonly configuracion: ConfiguracionService,
  ) {}

  async calcular(
    producto: ProductoACostear,
    nivel = 0,
  ): Promise<CostosCalculados> {
    const faltantes: string[] = [];
    const lineas = [
      ...(producto.referencia?.insumos ?? []),
      ...producto.insumosAdicionales,
    ];
    const ids = [...new Set(lineas.map((l) => l.insumoId))];
    const [insumos, precios, { costoManoObraHora }] = await Promise.all([
      this.insumos.listarPorIds(ids),
      this.lotes.precioVigentePorInsumo(ids),
      this.configuracion.obtener(),
    ]);
    const porId = new Map(insumos.map((i) => [i.id, i]));

    const costear = (linea: LineaACostear) => {
      const insumo = porId.get(linea.insumoId);
      const precio = precios.get(linea.insumoId);
      if (!insumo) return null;
      if (precio === undefined) {
        faltantes.push(
          `${insumo.nombre} todavía no tiene precio: registrá una entrada de lote.`,
        );
        return null;
      }
      const factor = factorDeConversion(linea.sigla, insumo.unidadMedida.sigla);
      if (factor === null) return null;
      return {
        cantidadEnUnidadDelInsumo: linea.cantidad * factor,
        precioUnitario: precio,
      };
    };

    let desglose: DesgloseCosto | null = null;
    if (producto.tipoProducto === TipoProducto.Elaborado) {
      if (!producto.referencia) {
        faltantes.push('Falta la escala de referencia de la receta.');
      } else {
        const costeados = producto.referencia.insumos.map(costear);
        if (faltantes.length === 0) {
          desglose = costoDeLaTanda({
            insumos: costeados.filter((c) => c !== null),
            horas: producto.referencia.horas,
            valorHora: costoManoObraHora,
            porcentajeIndirectos: producto.porcentajeGastosIndirectos,
            componentes: 0,
            unidadesRinde: producto.referencia.unidadesRinde,
          });
        }
      }
    } else {
      const adicionales = producto.insumosAdicionales.map(costear);
      let componentes = 0;
      for (const componente of producto.componentes) {
        const costo = await this.costoPorUnidadBase(
          componente.productoId,
          nivel + 1,
        );
        if (typeof costo === 'string') faltantes.push(costo);
        else componentes += costo * componente.cantidad;
      }
      if (faltantes.length === 0) {
        desglose = costoDeLaTanda({
          insumos: adicionales.filter((c) => c !== null),
          horas: 0,
          valorHora: costoManoObraHora,
          porcentajeIndirectos: producto.porcentajeGastosIndirectos,
          componentes,
          unidadesRinde: 1,
        });
      }
    }

    const presentaciones = producto.presentaciones.map((p) => {
      const calculo = desglose
        ? costearPresentacion({
            porUnidadBase: desglose.porUnidadBase,
            unidadesBase: p.unidadesBase,
            porcentajeMargen: producto.porcentajeMargen,
            precioVenta: p.precioVenta,
          })
        : null;
      return {
        id: p.id,
        nombre: p.nombre,
        unidadesBase: p.unidadesBase,
        costo: calculo?.costo ?? null,
        precioBase: calculo?.precioBase ?? null,
        precioVenta: p.precioVenta,
        margenReal: calculo?.margenReal ?? null,
        debajoDelCosto: calculo?.debajoDelCosto ?? false,
      };
    });
    const advertencias = presentaciones
      .filter((p) => p.debajoDelCosto)
      .map(
        (p) =>
          `El precio de venta de "${p.nombre}" está por debajo del costo. Revisá los valores antes de guardar.`,
      );
    return {
      costo: desglose,
      presentaciones,
      faltantes: [...new Set(faltantes)],
      advertencias,
    };
  }

  /** Costo por unidad base de un producto guardado, o el motivo por el que no se puede calcular. */
  private async costoPorUnidadBase(
    productoId: string,
    nivel: number,
  ): Promise<number | string> {
    const producto = await this.productos.cargarCompleto(productoId);
    if (!producto) return 'Uno de los productos de la caja ya no existe.';
    if (nivel > PROFUNDIDAD_MAXIMA) {
      return `No se puede calcular el costo de ${producto.nombre}: hay cajas dentro de cajas en círculo.`;
    }
    const receta = (await this.recetas.deProductos([productoId])).get(
      productoId,
    );
    const resultado = await this.calcular(
      aCostear(producto, receta ?? null),
      nivel,
    );
    if (!resultado.costo) {
      return `No se puede calcular el costo de ${producto.nombre}: ${resultado.faltantes[0] ?? 'le falta la receta'}`;
    }
    return resultado.costo.porUnidadBase;
  }

  /** Los costos actuales de un producto guardado. */
  async deProductoGuardado(producto: Producto): Promise<CostosCalculados> {
    const receta = (await this.recetas.deProductos([producto.id])).get(
      producto.id,
    );
    return this.calcular(aCostear(producto, receta ?? null));
  }
}

/** Arma lo que se costea a partir de un producto guardado (con sus presentaciones activas). */
export function aCostear(
  producto: Producto,
  receta: Receta | null,
): ProductoACostear {
  const escalas = receta?.escalas ?? [];
  const referencia = escalas.find((e) => e.esReferencia) ?? null;
  const lineas = (e: (typeof escalas)[number] | null) =>
    (e?.detalles ?? []).map((d) => ({
      insumoId: d.insumo.id,
      cantidad: d.cantidadRequerida,
      sigla: d.unidadMedida.sigla,
    }));
  const esElaborado = producto.tipoProducto === TipoProducto.Elaborado;
  return {
    tipoProducto: producto.tipoProducto,
    porcentajeGastosIndirectos: producto.porcentajeGastosIndirectos,
    porcentajeMargen: producto.porcentajeMargen,
    referencia:
      esElaborado && referencia
        ? {
            unidadesRinde: referencia.unidadesRinde,
            horas: referencia.tiempoElaboracionHoras,
            insumos: lineas(referencia),
          }
        : null,
    componentes: (producto.componentes ?? []).map((c) => ({
      productoId: c.componente.id,
      cantidad: c.cantidad,
    })),
    insumosAdicionales: esElaborado ? [] : lineas(escalas[0] ?? null),
    presentaciones: (producto.modalidades ?? [])
      .filter((m) => m.activo)
      .map((m) => ({
        id: m.id,
        nombre: m.nombre,
        unidadesBase: m.unidadesBase,
        precioVenta: m.precioVenta,
      })),
  };
}
