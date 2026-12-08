import { Injectable } from '@nestjs/common';
import { ErrorDeCampo } from '../../../common/errores/excepciones';
import {
  formatearMonto,
  multiplicarMonto,
  sumarMontos,
} from '../../../common/utils/dinero';
import { instanteLocal, sumarDias } from '../../../common/utils/fechas';
import {
  ExcelService,
  type HojaExcel,
} from '../../../integraciones/excel/excel.service';
import {
  type GrupoPdf,
  PdfService,
} from '../../../integraciones/pdf/pdf.service';
import { PreciosService } from '../../inventario-catalogo/precios/precios.service';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { Venta } from '../../punto-venta/ventas/entities/venta.entity';
import { VentasService } from '../../punto-venta/ventas/ventas.service';
import { CampanaReactivacionService } from '../automatizaciones/campana-reactivacion/campana-reactivacion.service';
import {
  ETIQUETAS_SEGMENTO,
  ORDEN_SEGMENTOS,
  textoPorcentaje,
} from '../automatizaciones/campana-reactivacion/campana.calculos';
import type { ConsultarReporteCampanaDto } from './dto/consultar-reporte-campana.dto';
import type {
  ComparacionDeGrupo,
  EfectividadCampana,
  ReporteCampana,
} from './dto/respuesta-reporte-campana.dto';
import {
  type Compra,
  compararPorcentajes,
  efectividad,
  ETIQUETAS_ESTADO_CAMPANA,
  medirContacto,
  MINIMO_PARA_RECOMENDAR,
  type UsoDeCupon,
} from './reporte-campana.calculos';
import { costoEnElMomento } from './reporte-rentabilidad.calculos';
import { completarPeriodo } from './reporte-ventas.service';
import { fechaCorta, fechaHoraCorta, plural } from './reportes.formato';

const MS_POR_DIA = 24 * 60 * 60 * 1000;

export const SIN_EJECUCIONES =
  'Sin campañas ejecutadas en el período seleccionado.';

/** Reporte de Efectividad de Campaña de Reactivación (UC-69): consulta, PDF y Excel. */
@Injectable()
export class ReporteCampanaService {
  constructor(
    private readonly campana: CampanaReactivacionService,
    private readonly ventas: VentasService,
    private readonly pedidos: PedidosService,
    private readonly precios: PreciosService,
    private readonly pdf: PdfService,
    private readonly excel: ExcelService,
  ) {}

  async generar(datos: ConsultarReporteCampanaDto): Promise<ReporteCampana> {
    const { desde, hasta } = completarPeriodo({
      desde: datos.desde,
      hasta: datos.hasta,
    });
    const inicio = instanteLocal(desde, '00:00');
    const fin = new Date(
      instanteLocal(sumarDias(hasta, 1), '00:00').getTime() - 1,
    );
    const [hayEjecuciones, ejecucionesDelPeriodo, dias, reglas] =
      await Promise.all([
        this.campana.hayEjecuciones(),
        this.campana.ejecucionesEntre(inicio, fin),
        this.campana.diasDeSeguimiento(),
        this.campana.reglasVigentes(),
      ]);
    const elegida = datos.ejecucionId
      ? ejecucionesDelPeriodo.find((e) => e.id === datos.ejecucionId)
      : undefined;
    if (datos.ejecucionId && !elegida) {
      throw new ErrorDeCampo(
        'ejecucionId',
        'Elegí una ejecución del período seleccionado.',
      );
    }
    const ejecuciones = elegida ? [elegida] : ejecucionesDelPeriodo;
    const contactos = await this.campana.contactosDe(
      ejecuciones.map((e) => e.id),
    );

    const [compras, usos] = await Promise.all([
      this.comprasDe(
        contactos.map((c) => ({
          clienteId: c.cliente.id,
          desde: c.fechaContacto,
        })),
        dias,
      ),
      this.usosDeCupon(
        contactos.flatMap((c) => (c.ventaCupon ? [c.ventaCupon.id] : [])),
      ),
    ]);
    const medidos = contactos.map((c) => {
      const venta = c.ventaCupon ? usos.get(c.ventaCupon.id) : undefined;
      return {
        contacto: c,
        venta: venta ?? null,
        medida: {
          ...medirContacto(c, compras.get(c.cliente.id) ?? [], dias),
          usoCupon: venta?.uso ?? null,
        },
      };
    });
    const porSegmento = ORDEN_SEGMENTOS.map((segmento) => ({
      segmento,
      etiqueta: ETIQUETAS_SEGMENTO[segmento],
      efectividad: efectividad(
        medidos
          .filter((m) => m.contacto.segmento === segmento)
          .map((m) => m.medida),
      ),
    })).filter((grupo) => grupo.efectividad.contactados > 0);

    return {
      filtros: {
        desde,
        hasta,
        ejecucion: elegida ? fechaHoraCorta(elegida.fechaEjecucion) : 'Todas',
      },
      hayEjecuciones,
      ejecuciones: ejecucionesDelPeriodo.map((e) => ({
        id: e.id,
        fechaEjecucion: e.fechaEjecucion.toISOString(),
        umbralAplicadoDias: e.umbralAplicadoDias,
      })),
      diasSeguimiento: dias,
      resumen: efectividad(medidos.map((m) => m.medida)),
      porSegmento,
      cupones: compararPorcentajes(
        medidos.flatMap(({ contacto, medida }) =>
          contacto.porcentajeCupon === null
            ? []
            : [
                {
                  segmento: contacto.segmento,
                  porcentaje: contacto.porcentajeCupon,
                  uso: medida.usoCupon,
                },
              ],
        ),
        reglas,
      ),
      minimoParaRecomendar: MINIMO_PARA_RECOMENDAR,
      contactos: medidos.map(({ contacto, medida, venta }) => ({
        cliente: `${contacto.cliente.persona.nombre} ${contacto.cliente.persona.apellido}`,
        segmento: contacto.segmento,
        segmentoEtiqueta: ETIQUETAS_SEGMENTO[contacto.segmento],
        fechaContacto: contacto.fechaContacto.toISOString(),
        estado: contacto.estado,
        estadoEtiqueta: ETIQUETAS_ESTADO_CAMPANA[contacto.estado],
        fechaReactivacion: contacto.fechaReactivacion?.toISOString() ?? null,
        montoReactivacion: medida.montoReactivacion,
        cupon:
          contacto.codigoCupon && contacto.porcentajeCupon !== null
            ? {
                codigo: contacto.codigoCupon,
                porcentaje: contacto.porcentajeCupon,
                numeroVenta: venta?.numeroVenta ?? null,
                descuento: venta?.uso.descuento ?? null,
              }
            : null,
      })),
    };
  }

  async pdfDelReporte(
    datos: ConsultarReporteCampanaDto,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const reporte = await this.generar(datos);
    const { resumen, filtros } = reporte;
    const archivo = await this.pdf.reporte({
      titulo: 'Efectividad de la campaña de reactivación',
      filtros: lineasDeLaCampana(reporte),
      indicadores: indicadores(resumen),
      secciones: [
        ...reporte.porSegmento.map((grupo) => ({
          titulo: grupo.etiqueta,
          filas: indicadores(grupo.efectividad),
        })),
        ...reporte.cupones.map((grupo) => ({
          titulo: `Cupones · ${grupo.etiqueta}`,
          filas: [
            ...grupo.porcentajes.map((p) => ({
              etiqueta: `${textoPorcentaje(p.porcentaje)}${p.papel ? ` (${p.papel})` : ''}`,
              valor:
                `${plural(p.contactados, 'contactado', 'contactados')} · ${p.usaronCupon} lo usaron · ` +
                `ganancia por contactado ${formatearMonto(p.gananciaPorContactado!)}`,
            })),
            {
              etiqueta: 'Recomendación',
              valor: grupo.recomendacion?.mensaje ?? grupo.aviso ?? '—',
            },
          ],
        })),
      ],
      columnasDetalle: ['Cliente', 'Contactado', 'Estado', 'Cupón'],
      proporcionesDetalle: [0.28, 0.18, 0.16, 0.2],
      detalle: reporte.porSegmento.map((grupo): GrupoPdf => ({
        titulo: grupo.etiqueta,
        filas: reporte.contactos
          .filter((c) => c.segmento === grupo.segmento)
          .map((c) => ({
            columnas: [
              c.cliente,
              fechaHoraCorta(new Date(c.fechaContacto)),
              c.estadoEtiqueta,
              textoCupon(c.cupon),
            ],
            monto: c.montoReactivacion ?? undefined,
          })),
        subtotal: {
          texto: `Subtotal: ${plural(grupo.efectividad.contactados, 'contactado', 'contactados')} · ${grupo.efectividad.reactivados} reactivados · ventas atribuidas`,
          monto: grupo.efectividad.ventasAtribuidas,
        },
      })),
      totalGeneral: {
        texto: `TOTAL: ${plural(resumen.contactados, 'contactado', 'contactados')} · ventas atribuidas`,
        monto: resumen.ventasAtribuidas,
      },
      sinDatos: SIN_EJECUCIONES,
    });
    return {
      archivo,
      nombre: `reporte-campana-${filtros.desde}-a-${filtros.hasta}.pdf`,
    };
  }

  async excelDelReporte(
    datos: ConsultarReporteCampanaDto,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const reporte = await this.generar(datos);
    const resumen: HojaExcel = {
      nombre: 'Resumen',
      titulo: 'Efectividad de la campaña de reactivación · Resumen',
      lineas: lineasDeLaCampana(reporte),
      columnas: [
        { titulo: 'Grupo', ancho: 24 },
        { titulo: 'Contactados', ancho: 12, formato: 'numero' },
        { titulo: 'Reactivados', ancho: 12, formato: 'numero' },
        { titulo: 'No respondieron', ancho: 15, formato: 'numero' },
        { titulo: 'En seguimiento', ancho: 15, formato: 'numero' },
        { titulo: 'Tasa (%)', ancho: 10, formato: 'numero' },
        { titulo: 'Ventas atribuidas', ancho: 18, formato: 'moneda' },
        { titulo: 'Usaron el cupón', ancho: 15, formato: 'numero' },
        { titulo: 'Ventas con cupón', ancho: 18, formato: 'moneda' },
        { titulo: 'Descuento otorgado', ancho: 18, formato: 'moneda' },
      ],
      filas: [
        ...reporte.porSegmento.map((g) =>
          filaDeEfectividad(g.etiqueta, g.efectividad),
        ),
        filaDeEfectividad('Total', reporte.resumen),
      ],
    };
    const cupones: HojaExcel = {
      nombre: 'Cupones',
      titulo: 'Efectividad de la campaña de reactivación · Cupones',
      lineas: lineasDeLaCampana(reporte),
      columnas: [
        { titulo: 'Grupo', ancho: 16 },
        { titulo: 'Porcentaje', ancho: 11, formato: 'numero' },
        { titulo: 'Papel', ancho: 12 },
        { titulo: 'Contactados', ancho: 12, formato: 'numero' },
        { titulo: 'Usaron el cupón', ancho: 15, formato: 'numero' },
        { titulo: 'Tasa de uso (%)', ancho: 15, formato: 'numero' },
        { titulo: 'Ventas con cupón', ancho: 18, formato: 'moneda' },
        { titulo: 'Descuento', ancho: 15, formato: 'moneda' },
        { titulo: 'Costo vendido', ancho: 15, formato: 'moneda' },
        { titulo: 'Ganancia', ancho: 15, formato: 'moneda' },
        { titulo: 'Ganancia por contactado', ancho: 22, formato: 'moneda' },
        { titulo: 'Recomendación', ancho: 60 },
      ],
      filas: reporte.cupones.flatMap((grupo: ComparacionDeGrupo) =>
        grupo.porcentajes.map((p, i) => [
          grupo.etiqueta,
          p.porcentaje,
          p.papel ?? '',
          p.contactados,
          p.usaronCupon,
          p.tasaUso!,
          p.ventasConCupon,
          p.descuentoOtorgado,
          p.costoVendido,
          p.ganancia,
          p.gananciaPorContactado!,
          i === 0 ? (grupo.recomendacion?.mensaje ?? grupo.aviso ?? '') : '',
        ]),
      ),
    };
    const detalle: HojaExcel = {
      nombre: 'Clientes',
      titulo: 'Efectividad de la campaña de reactivación · Clientes',
      lineas: lineasDeLaCampana(reporte),
      columnas: [
        { titulo: 'Cliente', ancho: 28 },
        { titulo: 'Grupo', ancho: 16 },
        { titulo: 'Contactado', ancho: 18 },
        { titulo: 'Estado', ancho: 16 },
        { titulo: 'Reactivación', ancho: 18 },
        { titulo: 'Compra de reactivación', ancho: 20, formato: 'moneda' },
        { titulo: 'Cupón', ancho: 14 },
        { titulo: 'Porcentaje', ancho: 11, formato: 'numero' },
        { titulo: 'Venta con cupón', ancho: 15 },
        { titulo: 'Descuento', ancho: 14, formato: 'moneda' },
      ],
      filas: reporte.contactos.map((c) => [
        c.cliente,
        c.segmentoEtiqueta,
        fechaHoraCorta(new Date(c.fechaContacto)),
        c.estadoEtiqueta,
        c.fechaReactivacion
          ? fechaHoraCorta(new Date(c.fechaReactivacion))
          : '',
        c.montoReactivacion ?? '',
        c.cupon?.codigo ?? '',
        c.cupon?.porcentaje ?? '',
        c.cupon?.numeroVenta ? `N° ${c.cupon.numeroVenta}` : '',
        c.cupon?.descuento ?? '',
      ]),
      conFiltros: true,
    };
    return {
      archivo: await this.excel.generar([resumen, cupones, detalle]),
      nombre: `reporte-campana-${reporte.filtros.desde}-a-${reporte.filtros.hasta}.xlsx`,
    };
  }

  /** Las compras (ventas y pedidos señados) de cada cliente desde su contacto hasta el fin del plazo. */
  private async comprasDe(
    contactos: { clienteId: string; desde: Date }[],
    dias: number,
  ): Promise<Map<string, Compra[]>> {
    const porCliente = new Map<string, Compra[]>();
    if (contactos.length === 0) return porCliente;
    const ids = [...new Set(contactos.map((c) => c.clienteId))];
    const desde = new Date(
      Math.min(...contactos.map((c) => c.desde.getTime())),
    );
    const hasta = new Date(
      Math.max(...contactos.map((c) => c.desde.getTime())) + dias * MS_POR_DIA,
    );
    const [ventas, pedidos] = await Promise.all([
      this.ventas.comprasDeClientes(ids, desde, hasta),
      this.pedidos.comprasDeClientes(ids, desde, hasta),
    ]);
    for (const compra of [...ventas, ...pedidos]) {
      porCliente.set(compra.clienteId, [
        ...(porCliente.get(compra.clienteId) ?? []),
        { fechaHora: compra.fechaHora, monto: compra.monto },
      ]);
    }
    return porCliente;
  }

  /**
   * Las compras hechas con cupón (solo las válidas: no anuladas ni pendientes de pago), con lo
   * que se cobró, lo que se descontó y el costo de lo vendido el día de la venta.
   */
  private async usosDeCupon(
    ventaIds: string[],
  ): Promise<Map<string, { numeroVenta: number; uso: UsoDeCupon }>> {
    const ventas = await this.ventas.comprasValidasConDetalles(ventaIds);
    const historial = await this.precios.historialDePresentaciones([
      ...new Set(ventas.flatMap((v) => v.detalles.map((d) => d.modalidad.id))),
    ]);
    return new Map(
      ventas.map((venta: Venta) => {
        const costos = venta.detalles.map((d) => {
          const unitario = costoEnElMomento(
            historial.get(d.modalidad.id),
            venta.fechaHora,
          );
          return unitario === null
            ? null
            : multiplicarMonto(unitario, d.cantidad);
        });
        return [
          venta.id,
          {
            numeroVenta: venta.numeroVenta,
            uso: {
              monto: venta.montoTotal,
              descuento: venta.montoDescuentoCupon ?? 0,
              costo: sumarMontos(costos.map((c) => c ?? 0)),
              costoIncompleto: costos.some((c) => c === null),
            },
          },
        ];
      }),
    );
  }
}

function textoCupon(cupon: ReporteCampana['contactos'][number]['cupon']) {
  if (!cupon) return '—';
  const base = `${cupon.codigo} (${textoPorcentaje(cupon.porcentaje)})`;
  return cupon.numeroVenta ? `${base}, usado` : base;
}

function indicadores(e: EfectividadCampana) {
  return [
    { etiqueta: 'Contactados', valor: String(e.contactados) },
    { etiqueta: 'Reactivados', valor: String(e.reactivados) },
    { etiqueta: 'No respondieron', valor: String(e.noRespondieron) },
    { etiqueta: 'En seguimiento', valor: String(e.enSeguimiento) },
    {
      etiqueta: 'Tasa de reactivación',
      valor:
        e.tasaReactivacion === null
          ? '—'
          : `${e.tasaReactivacion.toLocaleString('es-AR')} %`,
    },
    {
      etiqueta: 'Ventas atribuidas',
      valor: formatearMonto(e.ventasAtribuidas),
    },
    { etiqueta: 'Usaron el cupón', valor: String(e.usaronCupon) },
    { etiqueta: 'Ventas con cupón', valor: formatearMonto(e.ventasConCupon) },
    {
      etiqueta: 'Descuento otorgado',
      valor: formatearMonto(e.descuentoOtorgado),
    },
  ];
}

function filaDeEfectividad(nombre: string, e: EfectividadCampana) {
  return [
    nombre,
    e.contactados,
    e.reactivados,
    e.noRespondieron,
    e.enSeguimiento,
    e.tasaReactivacion ?? '',
    e.ventasAtribuidas,
    e.usaronCupon,
    e.ventasConCupon,
    e.descuentoOtorgado,
  ];
}

/** Los datos del período, como los lee una persona: los comparten el PDF y el Excel. */
function lineasDeLaCampana(reporte: ReporteCampana): string[] {
  const { filtros } = reporte;
  return [
    `Período: ${fechaCorta(filtros.desde)} al ${fechaCorta(filtros.hasta)}`,
    `Ejecución: ${filtros.ejecucion}`,
    `Plazo de seguimiento y del cupón: ${plural(reporte.diasSeguimiento, 'día', 'días')}`,
  ];
}
