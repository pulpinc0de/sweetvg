import { Injectable } from '@nestjs/common';
import { ErrorDeCampo } from '../../../common/errores/excepciones';
import { formatearMonto, sumarMontos } from '../../../common/utils/dinero';
import { fechaLocalISO, sumarDias } from '../../../common/utils/fechas';
import {
  type GrupoPdf,
  PdfService,
} from '../../../integraciones/pdf/pdf.service';
import { ClientesService } from '../../clientes/clientes.service';
import { NombreEstadoPedido } from '../../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import { describirPreparacion } from '../../pedidos-produccion/pedidos/pedidos.calculos';
import { ETIQUETAS_ESTADO_PEDIDO } from '../../pedidos-produccion/pedidos/pedidos.opciones';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { ConfiguracionService } from '../configuracion/configuracion.service';
import {
  type ConsultarReporteCapacidadDto,
  ESTADOS_ACTIVOS_DEL_REPORTE,
} from './dto/consultar-reporte-capacidad.dto';
import type {
  PedidoDelReporte,
  ReporteCapacidad,
} from './dto/respuesta-reporte-capacidad.dto';
import { indicadorDeCapacidad, semanaDe } from './reporte-capacidad.calculos';
import { fechaCorta, fechaHoraCorta, plural } from './reportes.formato';

export const SIN_PEDIDOS = 'Sin pedidos activos para el período seleccionado.';

/** El orden en que se recorren los estados: el del avance de un pedido. */
const ORDEN_DE_ESTADOS: NombreEstadoPedido[] = [
  NombreEstadoPedido.PendienteDeSena,
  NombreEstadoPedido.Senado,
  NombreEstadoPedido.EnProduccion,
  NombreEstadoPedido.ListoParaEntrega,
  NombreEstadoPedido.Entregado,
  NombreEstadoPedido.Cancelado,
];

const pedidos = (cantidad: number) => plural(cantidad, 'pedido', 'pedidos');

/** Reporte de Estado de Pedidos y Capacidad (UC-66): consulta y PDF de la lista filtrada. */
@Injectable()
export class ReporteCapacidadService {
  constructor(
    private readonly pedidos: PedidosService,
    private readonly clientes: ClientesService,
    private readonly configuracion: ConfiguracionService,
    private readonly pdf: PdfService,
  ) {}

  async generar(
    datos: ConsultarReporteCapacidadDto,
  ): Promise<ReporteCapacidad> {
    const hoy = fechaLocalISO();
    const { desde, hasta } = semanaDe(datos.semana ?? hoy);
    const cliente = datos.clienteId
      ? await this.clientes.buscarConPersona(datos.clienteId)
      : null;
    if (datos.clienteId && !cliente) {
      throw new ErrorDeCampo('clienteId', 'Elegí un cliente de la lista.');
    }
    const estados: NombreEstadoPedido[] = datos.estado
      ? [datos.estado]
      : [
          ...ESTADOS_ACTIVOS_DEL_REPORTE,
          ...(datos.incluirTerminados
            ? [NombreEstadoPedido.Entregado, NombreEstadoPedido.Cancelado]
            : []),
        ];
    const [config, comprometidos, encontrados] = await Promise.all([
      this.configuracion.obtener(),
      this.pedidos.contarConRetiroEntre(desde, hasta),
      this.pedidos.listarParaReporteDeCapacidad(
        desde,
        hasta,
        estados,
        datos.clienteId,
      ),
    ]);
    const lista = encontrados.map(dePedido);
    return {
      semana: { desde, hasta, esLaActual: semanaDe(hoy).desde === desde },
      filtros: {
        estado: datos.estado ? ETIQUETAS_ESTADO_PEDIDO[datos.estado] : 'Todos',
        cliente: cliente
          ? `${cliente.persona.nombre} ${cliente.persona.apellido}`
          : 'Todos',
        incluirTerminados: datos.incluirTerminados ?? false,
      },
      capacidad: indicadorDeCapacidad(
        comprometidos,
        config.capacidadMaxSemanal,
        config.porcentajeAlertaCapacidad,
      ),
      pedidos: lista,
      totales: {
        cantidad: lista.length,
        montoTotal: sumarMontos(lista.map((p) => p.montoTotal)),
      },
      porDia: Array.from({ length: 7 }, (_, i) => {
        const fecha = sumarDias(desde, i);
        return {
          fecha,
          cantidad: encontrados.filter(
            (p) => fechaLocalISO(p.fechaEntregaComprometida) === fecha,
          ).length,
        };
      }),
    };
  }

  async pdfDelReporte(
    datos: ConsultarReporteCapacidadDto,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const reporte = await this.generar(datos);
    const { semana, filtros, capacidad, totales } = reporte;
    const ocupacion =
      capacidad.porcentaje === null
        ? capacidad.mensaje
        : `${capacidad.pedidos} de ${capacidad.capacidadMaxima} (${capacidad.porcentaje} %) · ${capacidad.mensaje}`;
    const grupos = ORDEN_DE_ESTADOS.map((estado) => ({
      etiqueta: ETIQUETAS_ESTADO_PEDIDO[estado],
      pedidos: reporte.pedidos.filter((p) => p.estado === estado),
    })).filter((grupo) => grupo.pedidos.length > 0);

    const archivo = await this.pdf.reporte({
      titulo: 'Estado de pedidos y capacidad',
      filtros: [
        `Semana: ${fechaCorta(semana.desde)} al ${fechaCorta(semana.hasta)}`,
        `Estado: ${filtros.estado}`,
        `Cliente: ${filtros.cliente}`,
        `Incluye entregados y cancelados: ${filtros.incluirTerminados ? 'Sí' : 'No'}`,
      ],
      indicadores: [
        { etiqueta: 'Ocupación de la semana', valor: ocupacion },
        { etiqueta: 'Pedidos listados', valor: String(totales.cantidad) },
        { etiqueta: 'Monto total', valor: formatearMonto(totales.montoTotal) },
      ],
      secciones: [],
      columnasDetalle: ['N°', 'Retiro', 'Cliente', 'Qué se prepara'],
      proporcionesDetalle: [0.08, 0.17, 0.25, 0.32],
      detalle: grupos.map((grupo): GrupoPdf => ({
        titulo: grupo.etiqueta,
        filas: grupo.pedidos.map((p) => ({
          columnas: [
            String(p.numero),
            fechaHoraCorta(new Date(p.fechaEntrega)),
            p.cliente,
            p.descripcion,
          ],
          monto: p.montoTotal,
        })),
        subtotal: {
          texto: `Subtotal ${grupo.etiqueta}: ${pedidos(grupo.pedidos.length)}`,
          monto: sumarMontos(grupo.pedidos.map((p) => p.montoTotal)),
        },
      })),
      totalGeneral: {
        texto: `TOTAL GENERAL: ${pedidos(totales.cantidad)}`,
        monto: totales.montoTotal,
      },
      sinDatos: SIN_PEDIDOS,
    });
    return {
      archivo,
      nombre: `reporte-pedidos-semana-${semana.desde}.pdf`,
    };
  }
}

export function dePedido(pedido: Pedido): PedidoDelReporte {
  return {
    id: pedido.id,
    numero: pedido.numeroPedido,
    cliente: `${pedido.cliente.persona.nombre} ${pedido.cliente.persona.apellido}`,
    fechaEntrega: pedido.fechaEntregaComprometida.toISOString(),
    estado: pedido.estado.nombre,
    estadoEtiqueta: ETIQUETAS_ESTADO_PEDIDO[pedido.estado.nombre],
    descripcion: describirPreparacion(pedido) || '—',
    montoTotal: pedido.montoTotal,
  };
}
