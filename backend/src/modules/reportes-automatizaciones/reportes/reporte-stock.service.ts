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
import { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import {
  ExcelService,
  type HojaExcel,
} from '../../../integraciones/excel/excel.service';
import {
  type GrupoPdf,
  PdfService,
} from '../../../integraciones/pdf/pdf.service';
import { InsumosService } from '../../inventario-catalogo/insumos/insumos.service';
import { LotesService } from '../../inventario-catalogo/insumos/lotes.service';
import type { SolicitudCotizacion } from '../../inventario-catalogo/proveedores/entities/solicitud-cotizacion.entity';
import { ProveedoresService } from '../../inventario-catalogo/proveedores/proveedores.service';
import { SolicitudesCotizacionService } from '../../inventario-catalogo/proveedores/solicitudes-cotizacion.service';
import type {
  ConsultarHistorialCotizacionesDto,
  ConsultarReporteStockDto,
} from './dto/consultar-reporte-stock.dto';
import {
  type DetalleSolicitudCotizacion,
  EstadoStockReporte,
  ETIQUETAS_ESTADO_SDC,
  ETIQUETAS_ESTADO_STOCK,
  type HistorialCotizaciones,
  type InsumoDelReporte,
  type OpcionProveedor,
  type ReporteStock,
  type SolicitudDelHistorial,
} from './dto/respuesta-reporte-stock.dto';
import {
  estadoDelStock,
  PRIORIDAD_ESTADO_STOCK,
} from './reporte-stock.calculos';
import {
  cantidadConUnidad,
  fechaCorta,
  fechaHoraCorta,
  plural,
} from './reportes.formato';

/** Cuántos insumos se leen como máximo: un negocio unipersonal maneja muchos menos. */
const MAXIMO_INSUMOS = 1000;
const SIN_PROVEEDOR = 'Sin proveedor principal';
export const SIN_INSUMOS = 'Ningún insumo coincide con los filtros.';
export const SIN_SOLICITUDES = 'Ninguna solicitud coincide con los filtros.';

const insumos = (cantidad: number) => plural(cantidad, 'insumo', 'insumos');
const solicitudes = (cantidad: number) =>
  plural(cantidad, 'solicitud', 'solicitudes');

/**
 * Reporte de Stock de Insumos e Historial de Solicitudes de Cotización (UC-70): el panel de
 * stock, el historial de las SdC que generó MI-02, el detalle de una SdC y sus exportaciones.
 */
@Injectable()
export class ReporteStockService {
  constructor(
    private readonly insumos: InsumosService,
    private readonly lotes: LotesService,
    private readonly proveedores: ProveedoresService,
    private readonly cotizaciones: SolicitudesCotizacionService,
    private readonly almacenamiento: AlmacenamientoService,
    private readonly pdf: PdfService,
    private readonly excel: ExcelService,
  ) {}

  /** Todos los proveedores (también los dados de baja, que pueden figurar en el historial). */
  async opcionesDeProveedor(): Promise<OpcionProveedor[]> {
    const { filas } = await this.proveedores.buscar({
      pagina: 1,
      limite: MAXIMO_INSUMOS,
    });
    return filas.map(({ id, nombre, activo }) => ({ id, nombre, activo }));
  }

  async stock(filtros: ConsultarReporteStockDto): Promise<ReporteStock> {
    const proveedor = await this.proveedorDelFiltro(filtros.proveedorId);
    const { filas } = await this.insumos.buscar({
      activo: true,
      pagina: 1,
      limite: MAXIMO_INSUMOS,
    });
    const stock = await this.lotes.stockPorInsumo(
      filas.map((i) => i.id),
      fechaLocalISO(),
    );
    const lista = filas
      .filter(
        (i) => !proveedor || i.proveedores.some((p) => p.id === proveedor.id),
      )
      .map((insumo): InsumoDelReporte => {
        const stockActual = stock.get(insumo.id) ?? 0;
        const estado = estadoDelStock(stockActual, insumo.stockMinimo);
        return {
          id: insumo.id,
          nombre: insumo.nombre,
          unidad: insumo.unidadMedida.sigla,
          stockActual,
          stockMinimo: insumo.stockMinimo,
          stockMaximo: insumo.stockMaximo,
          proveedor:
            insumo.proveedores.length > 0
              ? insumo.proveedores
                  .map((p) => p.nombre)
                  .sort((a, b) => a.localeCompare(b, 'es'))
                  .join(', ')
              : null,
          estado,
          estadoEtiqueta: ETIQUETAS_ESTADO_STOCK[estado],
        };
      })
      .filter((i) => !filtros.estado || i.estado === filtros.estado)
      .sort(
        (a, b) =>
          PRIORIDAD_ESTADO_STOCK[a.estado] - PRIORIDAD_ESTADO_STOCK[b.estado] ||
          a.nombre.localeCompare(b.nombre, 'es'),
      );
    const contar = (estado: EstadoStockReporte) =>
      lista.filter((i) => i.estado === estado).length;
    return {
      filtros: {
        estado: filtros.estado
          ? ETIQUETAS_ESTADO_STOCK[filtros.estado]
          : 'Todos',
        proveedor: proveedor?.nombre ?? 'Todos',
      },
      hayInsumos: filas.length > 0,
      resumen: {
        total: lista.length,
        normal: contar(EstadoStockReporte.Normal),
        critico: contar(EstadoStockReporte.Critico),
        agotado: contar(EstadoStockReporte.Agotado),
      },
      insumos: lista,
    };
  }

  async historial(
    filtros: ConsultarHistorialCotizacionesDto,
  ): Promise<HistorialCotizaciones> {
    if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta) {
      throw new ErrorDeCampo(
        'hasta',
        'La fecha hasta no puede ser anterior a la fecha desde.',
      );
    }
    const proveedor = await this.proveedorDelFiltro(filtros.proveedorId);
    const encontradas = await this.cotizaciones.listar({
      proveedorId: filtros.proveedorId,
      desde: filtros.desde ? instanteLocal(filtros.desde, '00:00') : undefined,
      hasta: filtros.hasta
        ? new Date(
            instanteLocal(sumarDias(filtros.hasta, 1), '00:00').getTime() - 1,
          )
        : undefined,
      estado: filtros.estado,
    });
    return {
      filtros: {
        proveedor: proveedor?.nombre ?? 'Todos',
        desde: filtros.desde ?? null,
        hasta: filtros.hasta ?? null,
        estado: filtros.estado ? ETIQUETAS_ESTADO_SDC[filtros.estado] : 'Todos',
      },
      haySolicitudes:
        encontradas.length > 0 || (await this.cotizaciones.hayAlguna()),
      solicitudes: encontradas.map(deSolicitud),
    };
  }

  async detalle(id: string): Promise<DetalleSolicitudCotizacion> {
    const solicitud = await this.cotizaciones.buscarCompleta(id);
    if (!solicitud) {
      throw new ErrorDeNegocio(
        'No encontramos la solicitud de cotización.',
        404,
        'NO_ENCONTRADO',
      );
    }
    // Si el almacenamiento no responde, el detalle se muestra igual, sin el enlace al PDF.
    const urlPdf = solicitud.rutaPdf
      ? await this.almacenamiento
          .urlFirmada(solicitud.rutaPdf)
          .catch(() => null)
      : null;
    return {
      id: solicitud.id,
      numero: solicitud.numeroSdc,
      fechaEnvio: solicitud.fechaEnvio.toISOString(),
      proveedor: {
        nombre: solicitud.proveedor.nombre,
        contacto: solicitud.proveedor.contacto,
        telefono: solicitud.proveedor.telefono,
      },
      emailDestino: solicitud.emailDestino,
      estado: solicitud.estado,
      estadoEtiqueta: ETIQUETAS_ESTADO_SDC[solicitud.estado],
      items: solicitud.detalles.map((d) => ({
        insumo: d.insumo.nombre,
        cantidad: d.cantidadSolicitada,
        unidad: d.insumo.unidadMedida.sigla,
      })),
      urlPdf,
    };
  }

  async pdfDelStock(
    filtros: ConsultarReporteStockDto,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const reporte = await this.stock(filtros);
    const { resumen } = reporte;
    const archivo = await this.pdf.reporte({
      titulo: 'Stock de insumos',
      filtros: [
        `Fecha: ${fechaCorta(fechaLocalISO())}`,
        `Estado: ${reporte.filtros.estado}`,
        `Proveedor: ${reporte.filtros.proveedor}`,
      ],
      indicadores: [
        { etiqueta: 'Insumos listados', valor: String(resumen.total) },
        { etiqueta: 'Agotados', valor: String(resumen.agotado) },
        {
          etiqueta: 'Críticos (bajo el mínimo)',
          valor: String(resumen.critico),
        },
        { etiqueta: 'Normales', valor: String(resumen.normal) },
      ],
      secciones: [],
      columnasDetalle: ['Insumo', 'Stock actual', 'Mínimo', 'Máximo', 'Estado'],
      proporcionesDetalle: [0.36, 0.18, 0.16, 0.16, 0.14],
      conMonto: false,
      detalle: agruparPorProveedor(reporte.insumos, (i) => i.proveedor).map(
        ([proveedor, lista]): GrupoPdf => ({
          titulo: proveedor,
          filas: lista.map((i) => ({
            columnas: [
              i.nombre,
              cantidadConUnidad(i.stockActual, i.unidad),
              i.stockMinimo === null
                ? '—'
                : cantidadConUnidad(i.stockMinimo, i.unidad),
              i.stockMaximo === null
                ? '—'
                : cantidadConUnidad(i.stockMaximo, i.unidad),
              i.estadoEtiqueta,
            ],
          })),
          subtotal: {
            texto: `Subtotal ${proveedor}: ${resumenDeEstados(lista)}`,
          },
        }),
      ),
      totalGeneral: { texto: `TOTAL: ${resumenDeEstados(reporte.insumos)}` },
      sinDatos: reporte.hayInsumos
        ? SIN_INSUMOS
        : 'No hay insumos registrados.',
    });
    return { archivo, nombre: `reporte-stock-insumos-${fechaLocalISO()}.pdf` };
  }

  async excelDelStock(
    filtros: ConsultarReporteStockDto,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const reporte = await this.stock(filtros);
    const hoja: HojaExcel = {
      nombre: 'Stock de insumos',
      titulo: 'Stock de insumos',
      lineas: [
        `Estado: ${reporte.filtros.estado}`,
        `Proveedor: ${reporte.filtros.proveedor}`,
      ],
      columnas: [
        { titulo: 'Insumo', ancho: 32 },
        { titulo: 'Unidad', ancho: 8 },
        { titulo: 'Stock actual', ancho: 14, formato: 'numero' },
        { titulo: 'Stock mínimo', ancho: 14, formato: 'numero' },
        { titulo: 'Stock máximo', ancho: 14, formato: 'numero' },
        { titulo: 'Proveedor principal', ancho: 28 },
        { titulo: 'Estado', ancho: 12 },
      ],
      filas: reporte.insumos.map((i) => [
        i.nombre,
        i.unidad,
        i.stockActual,
        i.stockMinimo ?? '',
        i.stockMaximo ?? '',
        i.proveedor ?? SIN_PROVEEDOR,
        i.estadoEtiqueta,
      ]),
      conFiltros: true,
    };
    return {
      archivo: await this.excel.generar([hoja]),
      nombre: `reporte-stock-insumos-${fechaLocalISO()}.xlsx`,
    };
  }

  async pdfDelHistorial(
    filtros: ConsultarHistorialCotizacionesDto,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const historial = await this.historial(filtros);
    const lista = historial.solicitudes;
    const archivo = await this.pdf.reporte({
      titulo: 'Historial de solicitudes de cotización',
      filtros: lineasDelHistorial(historial.filtros),
      indicadores: [
        { etiqueta: 'Solicitudes listadas', valor: String(lista.length) },
        {
          etiqueta: 'Con error de envío',
          valor: String(lista.filter((s) => s.estado === 'ErrorEnvio').length),
        },
      ],
      secciones: [],
      columnasDetalle: ['N°', 'Fecha y hora', 'Insumos solicitados', 'Estado'],
      proporcionesDetalle: [0.08, 0.2, 0.54, 0.18],
      conMonto: false,
      detalle: agruparPorProveedor(lista, (s) => s.proveedor).map(
        ([proveedor, delProveedor]): GrupoPdf => ({
          titulo: proveedor,
          filas: delProveedor.map((s) => ({
            columnas: [
              String(s.numero),
              fechaHoraCorta(new Date(s.fechaEnvio)),
              s.insumos.join(', '),
              s.estadoEtiqueta,
            ],
          })),
          subtotal: {
            texto: `Subtotal ${proveedor}: ${solicitudes(delProveedor.length)}`,
          },
        }),
      ),
      totalGeneral: { texto: `TOTAL: ${solicitudes(lista.length)}` },
      sinDatos: historial.haySolicitudes
        ? SIN_SOLICITUDES
        : 'Sin solicitudes de cotización generadas.',
    });
    return { archivo, nombre: `historial-cotizaciones-${fechaLocalISO()}.pdf` };
  }

  async excelDelHistorial(
    filtros: ConsultarHistorialCotizacionesDto,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const historial = await this.historial(filtros);
    const hoja: HojaExcel = {
      nombre: 'Solicitudes de cotización',
      titulo: 'Historial de solicitudes de cotización',
      lineas: lineasDelHistorial(historial.filtros),
      columnas: [
        { titulo: 'N°', ancho: 8, formato: 'numero' },
        { titulo: 'Fecha y hora', ancho: 18 },
        { titulo: 'Proveedor', ancho: 28 },
        { titulo: 'Insumos solicitados', ancho: 60 },
        { titulo: 'Estado', ancho: 16 },
      ],
      filas: historial.solicitudes.map((s) => [
        s.numero,
        fechaHoraCorta(new Date(s.fechaEnvio)),
        s.proveedor,
        s.insumos.join(', '),
        s.estadoEtiqueta,
      ]),
      conFiltros: true,
    };
    return {
      archivo: await this.excel.generar([hoja]),
      nombre: `historial-cotizaciones-${fechaLocalISO()}.xlsx`,
    };
  }

  /** El proveedor elegido en un filtro; si no existe, se avisa junto al campo. */
  private async proveedorDelFiltro(id?: string) {
    if (!id) return null;
    const proveedor = await this.proveedores.buscarPorId(id);
    if (!proveedor) {
      throw new ErrorDeCampo('proveedorId', 'Elegí un proveedor de la lista.');
    }
    return proveedor;
  }
}

export function deSolicitud(
  solicitud: SolicitudCotizacion,
): SolicitudDelHistorial {
  return {
    id: solicitud.id,
    numero: solicitud.numeroSdc,
    fechaEnvio: solicitud.fechaEnvio.toISOString(),
    proveedor: solicitud.proveedor.nombre,
    insumos: solicitud.detalles.map(
      (d) =>
        `${d.insumo.nombre} (${cantidadConUnidad(d.cantidadSolicitada, d.insumo.unidadMedida.sigla)})`,
    ),
    estado: solicitud.estado,
    estadoEtiqueta: ETIQUETAS_ESTADO_SDC[solicitud.estado] ?? solicitud.estado,
  };
}

/** Agrupa por proveedor, en orden alfabético y con "Sin proveedor principal" al final. */
export function agruparPorProveedor<T>(
  lista: T[],
  proveedorDe: (item: T) => string | null,
): [string, T[]][] {
  const grupos = new Map<string, T[]>();
  for (const item of lista) {
    const clave = proveedorDe(item) ?? SIN_PROVEEDOR;
    grupos.set(clave, [...(grupos.get(clave) ?? []), item]);
  }
  return [...grupos.entries()].sort(([a], [b]) =>
    a === SIN_PROVEEDOR
      ? 1
      : b === SIN_PROVEEDOR
        ? -1
        : a.localeCompare(b, 'es'),
  );
}

function resumenDeEstados(lista: InsumoDelReporte[]): string {
  const cuantos = (estado: EstadoStockReporte) =>
    lista.filter((i) => i.estado === estado).length;
  return [
    insumos(lista.length),
    plural(cuantos(EstadoStockReporte.Critico), 'crítico', 'críticos'),
    plural(cuantos(EstadoStockReporte.Agotado), 'agotado', 'agotados'),
  ].join(' · ');
}

function lineasDelHistorial(
  filtros: HistorialCotizaciones['filtros'],
): string[] {
  const { desde, hasta } = filtros;
  const periodo =
    desde && hasta
      ? `${fechaCorta(desde)} al ${fechaCorta(hasta)}`
      : desde
        ? `desde el ${fechaCorta(desde)}`
        : hasta
          ? `hasta el ${fechaCorta(hasta)}`
          : 'todas las fechas';
  return [
    `Período: ${periodo}`,
    `Proveedor: ${filtros.proveedor}`,
    `Estado: ${filtros.estado}`,
  ];
}
