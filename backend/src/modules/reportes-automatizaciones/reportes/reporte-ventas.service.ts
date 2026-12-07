import { Injectable } from '@nestjs/common';
import { ErrorDeCampo } from '../../../common/errores/excepciones';
import { formatearMonto, sumarMontos } from '../../../common/utils/dinero';
import {
  fechaLocalISO,
  instanteLocal,
  sumarDias,
} from '../../../common/utils/fechas';
import {
  ExcelService,
  type HojaExcel,
} from '../../../integraciones/excel/excel.service';
import {
  type GrupoPdf,
  PdfService,
} from '../../../integraciones/pdf/pdf.service';
import { ClientesService } from '../../clientes/clientes.service';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import { NombreEstadoPedido } from '../../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { EstadoPago } from '../../punto-venta/pagos/entities/pago.entity';
import {
  CanalOrigenVenta,
  type Venta,
} from '../../punto-venta/ventas/entities/venta.entity';
import { VentasService } from '../../punto-venta/ventas/ventas.service';
import type { ConsultarReporteVentasDto } from './dto/consultar-reporte-ventas.dto';
import {
  CanalReporte,
  ETIQUETAS_CANAL_REPORTE,
  type FiltrosAplicados,
  type ReporteVentas,
} from './dto/respuesta-reporte-ventas.dto';
import type { VentasDelInicio } from './dto/respuesta-ventas-inicio.dto';
import {
  calcularReporteVentas,
  type CriteriosReporte,
  diasDelPeriodo,
  repartirTotal,
  type RenglonVendido,
  type TransaccionVendida,
} from './reporte-ventas.calculos';
import { fechaCorta, horaCorta, plural } from './reportes.formato';

/** Un período de hasta un año: más largo, el reporte deja de ser útil y se vuelve pesado. */
const MAXIMO_DIAS = 366;
/** Cuántos días muestra el inicio del panel. */
const DIAS_DEL_INICIO = 30;
export const SIN_REGISTROS = 'Sin registros para el período seleccionado.';

const nombreDe = (persona?: { nombre: string; apellido: string } | null) =>
  persona ? `${persona.nombre} ${persona.apellido}` : 'Consumidor final';

/** Reporte de Ventas por Período (UC-63): consulta, PDF con corte de control y Excel. */
@Injectable()
export class ReporteVentasService {
  constructor(
    private readonly ventas: VentasService,
    private readonly pedidos: PedidosService,
    private readonly productos: ProductosService,
    private readonly clientes: ClientesService,
    private readonly pdf: PdfService,
    private readonly excel: ExcelService,
  ) {}

  async generar(datos: ConsultarReporteVentasDto): Promise<ReporteVentas> {
    const criterios = completarPeriodo(datos);
    const filtros = await this.describirFiltros(criterios);
    const inicio = instanteLocal(criterios.desde, '00:00');
    const fin = new Date(
      instanteLocal(sumarDias(criterios.hasta, 1), '00:00').getTime() - 1,
    );
    const [ventas, pedidos] = await Promise.all([
      this.ventas.paraReporte(inicio, fin),
      this.pedidos.entregadosEntre(inicio, fin),
    ]);
    const transacciones = [...ventas.map(deVenta), ...pedidos.map(dePedido)];
    return { filtros, ...calcularReporteVentas(transacciones, criterios) };
  }

  /**
   * Los últimos 30 días (contando hoy) comparados con los 30 anteriores, con el mismo criterio que
   * el reporte: ventas, compras online pagadas y pedidos entregados.
   */
  async resumenDelInicio(hoy = fechaLocalISO()): Promise<VentasDelInicio> {
    const desde = sumarDias(hoy, 1 - DIAS_DEL_INICIO);
    const [actual, anterior] = await Promise.all([
      this.generar({ desde, hasta: hoy }),
      this.generar({
        desde: sumarDias(desde, -DIAS_DEL_INICIO),
        hasta: sumarDias(desde, -1),
      }),
    ]);
    const { total, cantidad } = actual.resumen;
    const totalAnterior = anterior.resumen.total;
    return {
      desde,
      hasta: hoy,
      total,
      cantidad,
      totalAnterior,
      variacion:
        totalAnterior === 0
          ? null
          : Math.round(((total - totalAnterior) / totalAnterior) * 1000) / 10,
      evolucion: actual.evolucion,
    };
  }

  async pdfDelReporte(
    datos: ConsultarReporteVentasDto,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const reporte = await this.generar(datos);
    const { filtros, resumen } = reporte;
    const archivo = await this.pdf.reporte({
      titulo: 'Reporte de ventas',
      filtros: lineasDeFiltros(filtros),
      indicadores: [
        { etiqueta: 'Total recaudado', valor: formatearMonto(resumen.total) },
        { etiqueta: 'Transacciones', valor: String(resumen.cantidad) },
        {
          etiqueta: 'Ticket promedio',
          valor: formatearMonto(resumen.ticketPromedio),
        },
      ],
      secciones: [
        {
          titulo: 'Por canal',
          filas: reporte.porCanal.map((c) => ({
            etiqueta: `${c.etiqueta} (${plural(c.cantidad, 'transacción', 'transacciones')})`,
            valor: `${formatearMonto(c.total)} · ${c.porcentaje} %`,
          })),
        },
        {
          titulo: 'Los 5 más vendidos por unidades',
          filas: reporte.masVendidosPorUnidades.map((p) => ({
            etiqueta: p.descripcion,
            valor: plural(p.cantidad, 'unidad', 'unidades'),
          })),
        },
        {
          titulo: 'Los 5 más vendidos por monto',
          filas: reporte.masVendidosPorMonto.map((p) => ({
            etiqueta: p.descripcion,
            valor: formatearMonto(p.monto),
          })),
        },
      ],
      columnasDetalle: ['Comprobante', 'Hora', 'Cliente', 'Medio de pago'],
      detalle: reporte.detalle.map((canal): GrupoPdf => ({
        titulo: `Canal: ${canal.etiqueta}`,
        subgrupos: canal.dias.map((dia) => ({
          titulo: `Día ${fechaCorta(dia.fecha)}`,
          filas: dia.transacciones.map((t) => ({
            columnas: [t.comprobante, t.hora, t.cliente, t.medioPago],
            monto: t.monto,
          })),
          subtotal: {
            texto: `Subtotal del día: ${plural(dia.cantidad, 'transacción', 'transacciones')}`,
            monto: dia.total,
          },
        })),
        subtotal: {
          texto:
            `Subtotal ${canal.etiqueta}: ${plural(canal.cantidad, 'transacción', 'transacciones')} · ` +
            `ticket promedio ${formatearMonto(canal.ticketPromedio)} · ${canal.porcentaje} %`,
          monto: canal.total,
        },
      })),
      totalGeneral: {
        texto:
          `TOTAL GENERAL: ${plural(resumen.cantidad, 'transacción', 'transacciones')} · ` +
          `ticket promedio ${formatearMonto(resumen.ticketPromedio)}`,
        monto: resumen.total,
      },
      sinDatos: SIN_REGISTROS,
    });
    return {
      archivo,
      nombre: `reporte-ventas-${filtros.desde}-a-${filtros.hasta}.pdf`,
    };
  }

  async excelDelReporte(
    datos: ConsultarReporteVentasDto,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const reporte = await this.generar(datos);
    const { filtros, resumen } = reporte;
    const resumenHoja: HojaExcel = {
      nombre: 'Resumen',
      titulo: 'Reporte de ventas · Resumen',
      columnas: [
        { titulo: 'Concepto', ancho: 40 },
        { titulo: 'Valor', ancho: 22 },
        { titulo: 'Monto', ancho: 18, formato: 'moneda' },
      ],
      filas: [
        ...lineasDeFiltros(filtros).map((linea) => {
          const [concepto, ...valor] = linea.split(': ');
          return [concepto, valor.join(': '), ''];
        }),
        ['', '', ''],
        ['Total recaudado', '', resumen.total],
        ['Transacciones', resumen.cantidad, ''],
        ['Ticket promedio', '', resumen.ticketPromedio],
        ['', '', ''],
        ...reporte.porCanal.map((c) => [
          `Canal: ${c.etiqueta}`,
          `${c.cantidad} · ${c.porcentaje} %`,
          c.total,
        ]),
        ['', '', ''],
        ...reporte.masVendidosPorUnidades.map((p, i) => [
          `Más vendido por unidades ${i + 1}: ${p.descripcion}`,
          p.cantidad,
          p.monto,
        ]),
        ...reporte.masVendidosPorMonto.map((p, i) => [
          `Más vendido por monto ${i + 1}: ${p.descripcion}`,
          p.cantidad,
          p.monto,
        ]),
      ],
    };
    const detalleHoja: HojaExcel = {
      nombre: 'Detalle',
      titulo: 'Reporte de ventas · Detalle',
      lineas: lineasDeFiltros(filtros),
      columnas: [
        { titulo: 'Fecha', ancho: 12 },
        { titulo: 'Hora', ancho: 8 },
        { titulo: 'Canal', ancho: 24 },
        { titulo: 'Comprobante', ancho: 16 },
        { titulo: 'Cliente', ancho: 28 },
        { titulo: 'Medio de pago', ancho: 22 },
        { titulo: 'Monto', ancho: 14, formato: 'moneda' },
      ],
      filas: reporte.detalle.flatMap((canal) =>
        canal.dias.flatMap((dia) =>
          dia.transacciones.map((t) => [
            fechaCorta(dia.fecha),
            t.hora,
            canal.etiqueta,
            t.comprobante,
            t.cliente,
            t.medioPago,
            t.monto,
          ]),
        ),
      ),
      conFiltros: true,
    };
    return {
      archivo: await this.excel.generar([resumenHoja, detalleHoja]),
      nombre: `reporte-ventas-${filtros.desde}-a-${filtros.hasta}.xlsx`,
    };
  }

  /** Los filtros como los lee una persona. Si una categoría o un cliente no existe, se avisa. */
  private async describirFiltros(
    criterios: CriteriosReporte,
  ): Promise<FiltrosAplicados> {
    const [categoria, cliente] = await Promise.all([
      criterios.categoriaId
        ? this.productos.buscarCategoria(criterios.categoriaId)
        : null,
      criterios.clienteId
        ? this.clientes.buscarConPersona(criterios.clienteId)
        : null,
    ]);
    if (criterios.categoriaId && !categoria) {
      throw new ErrorDeCampo('categoriaId', 'Elegí una categoría de la lista.');
    }
    if (criterios.clienteId && !cliente) {
      throw new ErrorDeCampo('clienteId', 'Elegí un cliente de la lista.');
    }
    return {
      desde: criterios.desde,
      hasta: criterios.hasta,
      canal: criterios.canal
        ? ETIQUETAS_CANAL_REPORTE[criterios.canal]
        : 'Todos',
      categoria: categoria?.nombre ?? 'Todas',
      cliente: cliente ? nombreDe(cliente.persona) : 'Todos',
    };
  }
}

/** Sin fechas, el mes en curso. Valida que el período tenga sentido. */
export function completarPeriodo(
  datos: ConsultarReporteVentasDto,
  hoy = fechaLocalISO(),
): CriteriosReporte {
  const primeroDelMes = `${hoy.slice(0, 7)}-01`;
  const desde = datos.desde ?? primeroDelMes;
  const hasta =
    datos.hasta ??
    sumarDias(`${sumarDias(primeroDelMes, 32).slice(0, 7)}-01`, -1);
  if (desde > hasta) {
    throw new ErrorDeCampo(
      'hasta',
      'La fecha hasta no puede ser anterior a la fecha desde.',
    );
  }
  if (diasDelPeriodo(desde, hasta) > MAXIMO_DIAS) {
    throw new ErrorDeCampo('hasta', 'El período puede abarcar hasta un año.');
  }
  return {
    desde,
    hasta,
    canal: datos.canal,
    categoriaId: datos.categoriaId,
    clienteId: datos.clienteId,
  };
}

function lineasDeFiltros(filtros: FiltrosAplicados): string[] {
  return [
    `Período: ${fechaCorta(filtros.desde)} al ${fechaCorta(filtros.hasta)}`,
    `Canal: ${filtros.canal}`,
    `Categoría: ${filtros.categoria}`,
    `Cliente: ${filtros.cliente}`,
  ];
}

/** Una venta de mostrador (por su fecha) o una compra online (por la fecha de su pago). */
export function deVenta(venta: Venta): TransaccionVendida {
  const esOnline = venta.canalOrigen === CanalOrigenVenta.Online;
  const momento =
    esOnline && venta.pago ? venta.pago.fechaHora : venta.fechaHora;
  const detalles = venta.detalles ?? [];
  const montos = repartirTotal(
    detalles.map((d) => d.cantidad * d.precioUnitario),
    venta.montoTotal,
  );
  return {
    canal: esOnline ? CanalReporte.TiendaOnline : CanalReporte.Mostrador,
    comprobante: `Venta N° ${venta.numeroVenta}`,
    fecha: fechaLocalISO(momento),
    hora: horaCorta(momento),
    clienteId: venta.cliente?.id ?? null,
    cliente: nombreDe(venta.cliente?.persona),
    medioPago: venta.pago?.medioPago.nombre ?? '—',
    monto: venta.montoTotal,
    renglones: detalles.map((d, i) => ({
      clave: d.modalidad.id,
      descripcion: `${d.producto.nombre} — ${d.modalidad.nombre}`,
      categoriaId: d.producto.categoria.id,
      cantidad: d.cantidad,
      monto: montos[i],
    })),
  };
}

/**
 * Un pedido entregado, por la fecha en que se entregó. Sus productos (la mesa dulce) suman a cada
 * producto; lo que resta del total es la torta personalizada, que va en una línea propia.
 */
export function dePedido(pedido: Pedido): TransaccionVendida {
  const entregas = (pedido.cambios ?? [])
    .filter((c) => c.estado.nombre === NombreEstadoPedido.Entregado)
    .sort((a, b) => b.fechaHora.getTime() - a.fechaHora.getTime());
  const momento = entregas[0]?.fechaHora ?? pedido.fechaEntregaComprometida;
  const renglones: RenglonVendido[] = (pedido.detalles ?? []).map((d) => ({
    clave: d.modalidad.id,
    descripcion: `${d.producto.nombre} — ${d.modalidad.nombre}`,
    categoriaId: d.producto.categoria.id,
    cantidad: d.cantidad,
    monto: Math.round(d.cantidad * d.precioUnitario * 100) / 100,
  }));
  const torta = sumarMontos([
    pedido.montoTotal,
    -sumarMontos(renglones.map((r) => r.monto)),
  ]);
  if (torta > 0) {
    renglones.push({
      clave: 'torta-personalizada',
      descripcion: 'Torta personalizada',
      categoriaId: null,
      cantidad: 1,
      monto: torta,
    });
  }
  const medios = [
    ...new Set(
      (pedido.pagos ?? [])
        .filter((p) => p.estado === EstadoPago.Completado)
        .map((p) => p.medioPago.nombre),
    ),
  ];
  return {
    canal: CanalReporte.PedidoPersonalizado,
    comprobante: `Pedido N° ${pedido.numeroPedido}`,
    fecha: fechaLocalISO(momento),
    hora: horaCorta(momento),
    clienteId: pedido.cliente?.id ?? null,
    cliente: nombreDe(pedido.cliente?.persona),
    medioPago: medios.join(' + ') || '—',
    monto: pedido.montoTotal,
    renglones,
  };
}
