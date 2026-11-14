import { Injectable } from '@nestjs/common';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import {
  fechaLocalISO,
  instanteLocal,
  sumarDias,
} from '../../../common/utils/fechas';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import { InsumosService } from '../insumos/insumos.service';
import type { HistorialPrecioInsumo } from '../precios/entities/historial-precio-insumo.entity';
import type { HistorialPrecioProducto } from '../precios/entities/historial-precio-producto.entity';
import { PreciosService } from '../precios/precios.service';
import { ProductosService } from '../productos/productos.service';
import type {
  BuscarElementoDto,
  ConsultarHistoricoDto,
} from './dto/consultar-historico.dto';
import type {
  HistoricoInsumo,
  HistoricoPresentacion,
  InsumoParaHistorico,
  PrecioDeInsumo,
  PrecioDePresentacion,
  ProductoParaHistorico,
} from './dto/respuesta-historico.dto';
import {
  huboCambiosEnElPeriodo,
  margenSobreCosto,
  variacion,
  vigentesEnElPeriodo,
} from './historico.calculos';

/** Cuántos resultados devuelve la búsqueda de insumos o productos. */
const LIMITE_BUSQUEDA = 20;
const SISTEMA = 'Sistema';

const ETIQUETAS_ORIGEN: Record<string, string> = {
  CompraLote: 'Compra de lote',
  Cotizacion: 'Cotización de proveedor',
};

const ETIQUETAS_MOTIVO: Record<string, string> = {
  Alta: 'Alta',
  AjustePrecio: 'Ajuste de precio',
  CambioCostoInsumos: 'Cambio de costo de insumos',
  ActualizacionPorcentual: 'Actualización porcentual',
  Reactivacion: 'Reactivación',
};

/**
 * Consultar Histórico de Precios (UC-58): la evolución del precio de un insumo, o del costo y el
 * precio de venta de una presentación de producto, en un período. Solo lectura.
 */
@Injectable()
export class HistoricoPreciosService {
  constructor(
    private readonly precios: PreciosService,
    private readonly insumos: InsumosService,
    private readonly productos: ProductosService,
    private readonly usuarios: UsuariosService,
  ) {}

  async buscarInsumos(
    datos: BuscarElementoDto,
  ): Promise<InsumoParaHistorico[]> {
    const { filas } = await this.insumos.buscar({
      texto: datos.texto,
      pagina: 1,
      limite: LIMITE_BUSQUEDA,
    });
    return filas.map((i) => ({
      id: i.id,
      nombre: i.nombre,
      unidad: i.unidadMedida.sigla,
      activo: i.activo,
    }));
  }

  async buscarProductos(
    datos: BuscarElementoDto,
  ): Promise<ProductoParaHistorico[]> {
    const productos = await this.productos.buscarConPresentaciones(
      datos.texto ?? '',
      LIMITE_BUSQUEDA,
    );
    return productos.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      activo: p.activo,
      presentaciones: p.modalidades.map((m) => ({
        id: m.id,
        nombre: m.nombre,
        activo: m.activo,
      })),
    }));
  }

  async deInsumo(
    id: string,
    datos: ConsultarHistoricoDto,
  ): Promise<HistoricoInsumo> {
    const insumo = await this.insumos.buscarPorId(id);
    if (!insumo) throw noEncontrado('No encontramos ese insumo.');
    const periodo = periodoDe(datos);
    const historial = await this.precios.historialDeInsumo(id);
    const enPeriodo = vigentesEnElPeriodo(
      historial,
      periodo.inicio,
      periodo.fin,
    );
    const nombres = await this.nombresDe(historial);
    const aPrecio = (h: HistorialPrecioInsumo): PrecioDeInsumo => ({
      precioUnitario: h.precioUnitario,
      fechaDesde: h.fechaDesde.toISOString(),
      fechaHasta: h.fechaHasta?.toISOString() ?? null,
      origen: h.origen,
      origenEtiqueta: ETIQUETAS_ORIGEN[h.origen] ?? h.origen,
      usuario: h.usuario ? (nombres.get(h.usuario.id) ?? SISTEMA) : SISTEMA,
    });
    const vigente = historial.find((h) => h.fechaHasta === null);
    return {
      insumo: {
        id: insumo.id,
        nombre: insumo.nombre,
        unidad: insumo.unidadMedida.sigla,
      },
      periodo: { desde: periodo.desde, hasta: periodo.hasta },
      hayRegistros: historial.length > 0,
      huboCambios: huboCambiosEnElPeriodo(
        historial,
        periodo.inicio,
        periodo.fin,
      ),
      vigente: vigente ? aPrecio(vigente) : null,
      variacion: variacion(enPeriodo.map((h) => h.precioUnitario)),
      registros: [...enPeriodo].reverse().map(aPrecio),
    };
  }

  async dePresentacion(
    id: string,
    datos: ConsultarHistoricoDto,
  ): Promise<HistoricoPresentacion> {
    const presentacion = await this.productos.buscarPresentacion(id);
    if (!presentacion) {
      throw noEncontrado('No encontramos esa presentación.');
    }
    const periodo = periodoDe(datos);
    const historial = await this.precios.historialDePresentacion(id);
    const enPeriodo = vigentesEnElPeriodo(
      historial,
      periodo.inicio,
      periodo.fin,
    );
    const nombres = await this.nombresDe(historial);
    const aPrecio = (h: HistorialPrecioProducto): PrecioDePresentacion => ({
      costoTotal: h.costoTotal,
      precioVenta: h.precioVenta,
      margen: margenSobreCosto(h.costoTotal, h.precioVenta),
      fechaDesde: h.fechaDesde.toISOString(),
      fechaHasta: h.fechaHasta?.toISOString() ?? null,
      motivo: h.motivo,
      motivoEtiqueta: ETIQUETAS_MOTIVO[h.motivo] ?? h.motivo,
      usuario: h.usuario ? (nombres.get(h.usuario.id) ?? SISTEMA) : SISTEMA,
    });
    const vigente = historial.find((h) => h.fechaHasta === null);
    return {
      presentacion: {
        id: presentacion.id,
        nombre: `${presentacion.producto.nombre} — ${presentacion.nombre}`,
        producto: presentacion.producto.nombre,
      },
      periodo: { desde: periodo.desde, hasta: periodo.hasta },
      hayRegistros: historial.length > 0,
      huboCambios: huboCambiosEnElPeriodo(
        historial,
        periodo.inicio,
        periodo.fin,
      ),
      vigente: vigente ? aPrecio(vigente) : null,
      variacionPrecio: variacion(enPeriodo.map((h) => h.precioVenta)),
      variacionCosto: variacion(enPeriodo.map((h) => h.costoTotal)),
      registros: [...enPeriodo].reverse().map(aPrecio),
    };
  }

  private nombresDe(
    historial: { usuario: { id: string } | null }[],
  ): Promise<Map<string, string>> {
    return this.usuarios.nombresDeUsuarios([
      ...new Set(historial.flatMap((h) => (h.usuario ? [h.usuario.id] : []))),
    ]);
  }
}

/** El período pedido; sin fechas, los últimos 12 meses hasta hoy. */
export function periodoDe(datos: ConsultarHistoricoDto, hoy = fechaLocalISO()) {
  const [anio, mes, dia] = hoy.split('-').map(Number);
  const haceUnAnio = new Date(Date.UTC(anio - 1, mes - 1, dia))
    .toISOString()
    .slice(0, 10);
  const desde = datos.desde ?? sumarDias(haceUnAnio, 1);
  const hasta = datos.hasta ?? hoy;
  if (desde > hasta) {
    throw new ErrorDeCampo(
      'hasta',
      'La fecha hasta no puede ser anterior a la fecha desde.',
    );
  }
  return {
    desde,
    hasta,
    inicio: instanteLocal(desde, '00:00'),
    fin: new Date(instanteLocal(sumarDias(hasta, 1), '00:00').getTime() - 1),
  };
}

function noEncontrado(mensaje: string): ErrorDeNegocio {
  return new ErrorDeNegocio(mensaje, 404, 'NO_ENCONTRADO');
}
