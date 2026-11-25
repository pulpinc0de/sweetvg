import { Injectable } from '@nestjs/common';
import { ErrorDeCampo } from '../../../common/errores/excepciones';
import { formatearMonto } from '../../../common/utils/dinero';
import { instanteLocal, sumarDias } from '../../../common/utils/fechas';
import {
  ExcelService,
  type HojaExcel,
} from '../../../integraciones/excel/excel.service';
import {
  type GrupoPdf,
  PdfService,
} from '../../../integraciones/pdf/pdf.service';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { VentasService } from '../../punto-venta/ventas/ventas.service';
import { CampanaReactivacionService } from '../automatizaciones/campana-reactivacion/campana-reactivacion.service';
import {
  TipoMensajeCampana,
  tipoMensajeDe,
} from '../automatizaciones/campana-reactivacion/campana.calculos';
import type { ConsultarReporteCampanaDto } from './dto/consultar-reporte-campana.dto';
import type {
  EfectividadCampana,
  ReporteCampana,
} from './dto/respuesta-reporte-campana.dto';
import {
  type Compra,
  efectividad,
  ETIQUETAS_ESTADO_CAMPANA,
  ETIQUETAS_TIPO_DESTINATARIO,
  ETIQUETAS_TIPO_MENSAJE,
  medirContacto,
} from './reporte-campana.calculos';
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
    const [hayEjecuciones, ejecucionesDelPeriodo, dias] = await Promise.all([
      this.campana.hayEjecuciones(),
      this.campana.ejecucionesEntre(inicio, fin),
      this.campana.diasDeSeguimiento(),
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

    const compras = await this.comprasDe(
      contactos.map((c) => ({
        clienteId: c.cliente.id,
        desde: c.fechaContacto,
      })),
      dias,
    );
    const medidos = contactos.map((c) => ({
      contacto: c,
      medida: medirContacto(c, compras.get(c.cliente.id) ?? [], dias),
    }));
    const porTipo = [TipoMensajeCampana.SinCompras, TipoMensajeCampana.Inactivo]
      .map((tipo) => ({
        tipo,
        etiqueta: ETIQUETAS_TIPO_MENSAJE[tipo],
        efectividad: efectividad(
          medidos
            .filter((m) => tipoMensajeDe(m.contacto.segmento) === tipo)
            .map((m) => m.medida),
        ),
      }))
      .filter((grupo) => grupo.efectividad.contactados > 0);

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
      porTipo,
      contactos: medidos.map(({ contacto, medida }) => ({
        cliente: `${contacto.cliente.persona.nombre} ${contacto.cliente.persona.apellido}`,
        tipoMensaje: tipoMensajeDe(contacto.segmento),
        tipoMensajeEtiqueta:
          ETIQUETAS_TIPO_DESTINATARIO[tipoMensajeDe(contacto.segmento)],
        fechaContacto: contacto.fechaContacto.toISOString(),
        estado: contacto.estado,
        estadoEtiqueta: ETIQUETAS_ESTADO_CAMPANA[contacto.estado],
        fechaReactivacion: contacto.fechaReactivacion?.toISOString() ?? null,
        montoReactivacion: medida.montoReactivacion,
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
      filtros: [
        `Período: ${fechaCorta(filtros.desde)} al ${fechaCorta(filtros.hasta)}`,
        `Ejecución: ${filtros.ejecucion}`,
        `Plazo de seguimiento: ${plural(reporte.diasSeguimiento, 'día', 'días')}`,
      ],
      indicadores: indicadores(resumen),
      secciones: reporte.porTipo.map((grupo) => ({
        titulo: grupo.etiqueta,
        filas: indicadores(grupo.efectividad).map((i) => ({
          etiqueta: i.etiqueta,
          valor: i.valor,
        })),
      })),
      columnasDetalle: ['Cliente', 'Contactado', 'Estado', 'Reactivación'],
      proporcionesDetalle: [0.3, 0.18, 0.16, 0.18],
      detalle: reporte.porTipo.map((grupo): GrupoPdf => ({
        titulo: `${ETIQUETAS_TIPO_DESTINATARIO[grupo.tipo]} (${grupo.etiqueta.toLowerCase()})`,
        filas: reporte.contactos
          .filter((c) => c.tipoMensaje === grupo.tipo)
          .map((c) => ({
            columnas: [
              c.cliente,
              fechaHoraCorta(new Date(c.fechaContacto)),
              c.estadoEtiqueta,
              c.fechaReactivacion
                ? fechaHoraCorta(new Date(c.fechaReactivacion))
                : '—',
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
      columnas: [
        { titulo: 'Grupo', ancho: 24 },
        { titulo: 'Contactados', ancho: 12, formato: 'numero' },
        { titulo: 'Reactivados', ancho: 12, formato: 'numero' },
        { titulo: 'No respondieron', ancho: 15, formato: 'numero' },
        { titulo: 'En seguimiento', ancho: 15, formato: 'numero' },
        { titulo: 'Tasa (%)', ancho: 10, formato: 'numero' },
        { titulo: 'Ventas atribuidas', ancho: 18, formato: 'moneda' },
      ],
      filas: [
        ...reporte.porTipo.map((g) =>
          filaDeEfectividad(g.etiqueta, g.efectividad),
        ),
        filaDeEfectividad('Total', reporte.resumen),
      ],
    };
    const detalle: HojaExcel = {
      nombre: 'Clientes',
      columnas: [
        { titulo: 'Cliente', ancho: 28 },
        { titulo: 'Tipo', ancho: 22 },
        { titulo: 'Contactado', ancho: 18 },
        { titulo: 'Estado', ancho: 16 },
        { titulo: 'Reactivación', ancho: 18 },
        { titulo: 'Compra de reactivación', ancho: 20, formato: 'moneda' },
      ],
      filas: reporte.contactos.map((c) => [
        c.cliente,
        c.tipoMensajeEtiqueta,
        fechaHoraCorta(new Date(c.fechaContacto)),
        c.estadoEtiqueta,
        c.fechaReactivacion
          ? fechaHoraCorta(new Date(c.fechaReactivacion))
          : '',
        c.montoReactivacion ?? '',
      ]),
      conFiltros: true,
    };
    return {
      archivo: await this.excel.generar([resumen, detalle]),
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
  ];
}
