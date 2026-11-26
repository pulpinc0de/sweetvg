import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { fechaLocalISO, instanteLocal } from '../../../common/utils/fechas';
import { multiplicarMonto, sumarMontos } from '../../../common/utils/dinero';
import { NombreEstadoPedido } from '../../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import { describirPedido } from '../../pedidos-produccion/pedidos/descripcion-pedido';
import { ETIQUETAS_TIPO_PAGO } from '../../pedidos-produccion/pedidos/pedidos.opciones';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { ETIQUETAS_TIPO_PEDIDO } from '../../pedidos-produccion/solicitudes-negocio/solicitudes.opciones';
import { EstadoPago } from '../../punto-venta/pagos/entities/pago.entity';
import type { Venta } from '../../punto-venta/ventas/entities/venta.entity';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import { VentasService } from '../../punto-venta/ventas/ventas.service';
import {
  CuponesService,
  describirCupon,
} from '../../reportes-automatizaciones/automatizaciones/campana-reactivacion/cupones.service';
import { textoCategoriaCupon } from '../../reportes-automatizaciones/automatizaciones/campana-reactivacion/campana.calculos';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { calcularSubtotal } from '../../punto-venta/ventas/ventas.calculos';
import type { LineaDelCarrito } from '../carrito/carrito.service';
import { CarritoService } from '../carrito/carrito.service';
import { PagosOnlineService } from '../pagos-online/pagos-online.service';
import type { IniciarCompraDto } from './dto/iniciar-compra.dto';
import type {
  CompraDelHistorial,
  CompraPendienteDeRetiro,
  CompraIniciada,
  CompraVista,
  CuponDeLaCompra,
  HorariosDeRetiro,
} from './dto/respuesta-compra.dto';
import { calcularDiasDeRetiro } from './retiro.calculos';
import {
  compararFechas,
  OrdenPorFecha,
  SentidoDeOrden,
} from '../../../common/utils/orden-por-fecha';

const compraNoEncontrada = () =>
  new ErrorDeNegocio('No encontramos esa compra.', 404, 'NO_ENCONTRADO');

/** Cuántos cobros abandonados se revisan por corrida. */
const LOTE_DE_COBROS_ABANDONADOS = 50;

/** Cierre de la compra de productos estándar: del carrito al pago online. */
@Injectable()
export class ComprasService {
  private readonly logger = new Logger(ComprasService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly carrito: CarritoService,
    private readonly ventas: VentasService,
    private readonly pagos: PagosService,
    private readonly pagosOnline: PagosOnlineService,
    private readonly configuracion: ConfiguracionService,
    private readonly pedidos: PedidosService,
    private readonly cupones: CuponesService,
  ) {}

  /**
   * El cupón de la campaña que el cliente tiene disponible y cuánto descontaría en su carrito de
   * hoy. Lo calcula el servidor; al pagar se vuelve a calcular.
   */
  async cupon(usuarioId: string): Promise<CuponDeLaCompra> {
    const { cliente, carritoId, lineas } =
      await this.carrito.lineasActuales(usuarioId);
    const ventaPropia = carritoId
      ? await this.ventas.idDeVentaDelCarrito(carritoId)
      : null;
    const vigente = await this.cupones.delCliente(cliente.id, ventaPropia);
    const total = calcularSubtotal(lineas);
    if (!vigente) {
      return {
        cupon: null,
        total,
        montoDescuento: 0,
        totalConCupon: total,
        aviso: null,
      };
    }
    const { total: montoDescuento } = await this.cupones.calcular(
      vigente,
      lineasConCupon(lineas),
    );
    const deSuCategoria =
      vigente.categoriaId === null ||
      lineas.some((l) => l.categoriaId === vigente.categoriaId);
    return {
      cupon: {
        codigo: vigente.codigo,
        porcentaje: vigente.porcentaje,
        vale: textoCategoriaCupon(vigente.categoria),
        vence: vigente.vence.toISOString(),
        descripcion: describirCupon(vigente),
      },
      total,
      montoDescuento,
      totalConCupon: sumarMontos([total, -montoDescuento]),
      aviso:
        montoDescuento > 0 || lineas.length === 0
          ? null
          : deSuCategoria
            ? 'Los productos de tu carrito no tienen descuento con el cupón.'
            : `Tu cupón vale para ${textoCategoriaCupon(vigente.categoria)}: agregá algún producto de esa categoría para usarlo.`,
    };
  }

  /** Los días y horas en que se puede retirar, según el horario de atención y los días no laborables. */
  async horariosDeRetiro(): Promise<HorariosDeRetiro> {
    return { hoy: fechaLocalISO(), dias: await this.diasDeRetiro() };
  }

  /**
   * Cierra la compra: revisa el carrito (stock y precios), valida el día y la hora de retiro,
   * deja lista la venta pendiente de pago y pide el cobro a la billetera virtual. El stock se
   * descuenta recién cuando se confirma el pago.
   */
  async iniciarCompra(
    usuarioId: string,
    datos: IniciarCompraDto,
  ): Promise<CompraIniciada> {
    const { cliente, carrito, lineas, total } =
      await this.carrito.revisarParaComprar(usuarioId);
    const fechaHoraRetiro = await this.validarRetiro(datos);

    // El cupón de la campaña: se vuelve a buscar y a calcular, aunque el cliente lo haya visto.
    let cupon: { id: string; porLinea: number[]; total: number } | null = null;
    if (datos.usarCupon) {
      const vigente = await this.cupones.delCliente(
        cliente.id,
        await this.ventas.idDeVentaDelCarrito(carrito.id),
      );
      if (!vigente) {
        throw new ErrorDeCampo(
          'usarCupon',
          'Ya no tenés un cupón disponible: vas a pagar sin el descuento.',
        );
      }
      const descuento = await this.cupones.exigirDescuento(
        vigente,
        lineasConCupon(lineas),
        'usarCupon',
      );
      cupon = { id: vigente.id, ...descuento };
    }

    const { venta, pago } = await this.dataSource.transaction(
      async (manager) => {
        const venta = await this.ventas.prepararVentaOnline(manager, {
          clienteId: cliente.id,
          carritoId: carrito.id,
          montoTotal: sumarMontos([total, -(cupon?.total ?? 0)]),
          montoDescuentoCupon: cupon?.total ?? null,
          fechaHoraRetiro,
          lineas,
        });
        // Si reintenta sin el cupón, el que había tomado vuelve a quedar libre.
        if (cupon) await this.cupones.vincular(manager, cupon.id, venta.id);
        else await this.cupones.liberar(manager, venta.id);
        const pago = await this.pagos.prepararPagoOnline(manager, venta);
        return { venta, pago };
      },
    );

    // Si MercadoPago no responde, la venta queda pendiente y el cliente puede reintentar.
    const urlPago = await this.pagosOnline.iniciarCobro(
      venta,
      pago,
      // Con cupón, cada producto se cobra con su descuento: la suma da el total de la venta.
      lineas.map((l, i) => ({
        titulo: l.titulo,
        cantidad: l.cantidad,
        precioUnitario: sumarMontos([
          l.precioUnitario,
          -Math.round(((cupon?.porLinea[i] ?? 0) * 100) / l.cantidad) / 100,
        ]),
      })),
      cliente.persona?.email ?? null,
    );
    return { ventaId: venta.id, numeroVenta: venta.numeroVenta, urlPago };
  }

  /** El estado y el comprobante de una compra propia. */
  async verCompra(usuarioId: string, ventaId: string): Promise<CompraVista> {
    const venta = await this.buscarCompraPropia(usuarioId, ventaId);
    const { minutosEsperaPago } = await this.configuracion.obtener();
    return this.armarVista(venta, minutosEsperaPago);
  }

  /** Las compras pagadas que el cliente todavía tiene que retirar, de la que se retira antes a la que se retira después. */
  async pendientesDeRetiro(
    usuarioId: string,
  ): Promise<CompraPendienteDeRetiro[]> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    const compras = await this.ventas.pendientesDeRetiroDelCliente(cliente.id);
    return compras.map((venta) => ({
      id: venta.id,
      numeroVenta: venta.numeroVenta,
      fechaHora: venta.fechaHora,
      fechaHoraRetiro: venta.fechaHoraRetiro,
      montoTotal: venta.montoTotal,
    }));
  }

  /**
   * Las compras que el cliente ya retiró, por fecha de compra (por defecto) o de retiro, de la
   * más reciente a la más antigua (por defecto) o al revés.
   */
  /**
   * Lo que el cliente ya retiró: sus compras de vidriera y sus pedidos personalizados entregados,
   * juntos y ordenados por fecha de compra o de retiro.
   */
  async historial(
    usuarioId: string,
    orden: OrdenPorFecha = OrdenPorFecha.Compra,
    sentido: SentidoDeOrden = SentidoDeOrden.Reciente,
  ): Promise<CompraDelHistorial[]> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    const [compras, pedidos] = await Promise.all([
      this.ventas.historialDelCliente(cliente.id),
      this.pedidos.entregadosDelCliente(cliente.id),
    ]);
    const filas: CompraDelHistorial[] = [
      ...compras.map((venta): CompraDelHistorial => ({
        origen: 'Compra',
        id: venta.id,
        numero: venta.numeroVenta,
        fechaHora: venta.fechaHora,
        fechaHoraRetiro: venta.fechaHoraRetiro,
        fechaHoraRetiroEfectivo: venta.fechaHoraRetiroEfectivo,
        tipo: 'Compra estándar',
        resumen: venta.detalles
          .map(
            (d) =>
              `${d.cantidad} × ${d.producto.nombre} (${d.modalidad.nombre})`,
          )
          .join(', '),
        montoTotal: venta.montoTotal,
        pagos: [],
      })),
      ...pedidos.map((pedido) => this.dePedidoEntregado(pedido)),
    ];
    // Por retiro cuenta cuándo lo retiró de verdad; si ese dato no está, la hora que había elegido.
    const fechaDe = (fila: CompraDelHistorial) =>
      orden === OrdenPorFecha.Retiro
        ? (fila.fechaHoraRetiroEfectivo ?? fila.fechaHoraRetiro)
        : fila.fechaHora;
    return filas.sort((a, b) =>
      compararFechas(fechaDe(a), fechaDe(b), sentido),
    );
  }

  /** Un pedido entregado en el historial: qué se preparó, cuándo se entregó y cómo se pagó. */
  private dePedidoEntregado(pedido: Pedido): CompraDelHistorial {
    const entregas = pedido.cambios
      .filter((c) => c.estado.nombre === NombreEstadoPedido.Entregado)
      .map((c) => c.fechaHora.getTime());
    const tipo = ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido];
    return {
      origen: 'Pedido',
      id: pedido.id,
      numero: pedido.numeroPedido,
      fechaHora: pedido.fechaPedido,
      fechaHoraRetiro: pedido.fechaEntregaComprometida,
      fechaHoraRetiroEfectivo:
        entregas.length > 0 ? new Date(Math.max(...entregas)) : null,
      tipo,
      resumen: describirPedido(pedido) || tipo,
      montoTotal: pedido.montoTotal,
      pagos: pedido.pagos
        .filter((pago) => pago.estado === EstadoPago.Completado)
        .sort((a, b) => a.fechaHora.getTime() - b.fechaHora.getTime())
        .map((pago) => ({
          concepto: ETIQUETAS_TIPO_PAGO[pago.tipo],
          medio: pago.medioPago.nombre,
          monto: pago.monto,
        })),
    };
  }

  /** Cuando la confirmación del pago no llegó: consulta a la billetera virtual cómo quedó. */
  async verificarPago(
    usuarioId: string,
    ventaId: string,
  ): Promise<CompraVista> {
    const venta = await this.buscarCompraPropia(usuarioId, ventaId);
    if (venta.pago?.estado === EstadoPago.PendienteConfirmacion) {
      await this.pagosOnline.verificarEstado(venta.pago);
    }
    return this.verCompra(usuarioId, ventaId);
  }

  /**
   * Cierra los cobros que quedaron sin terminar: los que siguen esperando confirmación pasado
   * el plazo de espera configurado. Devuelve cuántos revisó. Un cobro que falla no frena a los
   * demás: se reintenta en la próxima corrida.
   */
  async cerrarComprasAbandonadas(): Promise<number> {
    const { minutosEsperaPago } = await this.configuracion.obtener();
    const limite = new Date(Date.now() - minutosEsperaPago * 60_000);
    const pendientes = await this.pagos.pendientesDeConfirmarAntesDe(
      limite,
      LOTE_DE_COBROS_ABANDONADOS,
    );
    for (const pago of pendientes) {
      try {
        await this.pagosOnline.cerrarSiAbandonado(pago);
      } catch (error) {
        this.logger.error(
          `No se pudo cerrar el cobro abandonado ${pago.id}: se reintenta en la próxima corrida.`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
    return pendientes.length;
  }

  private async buscarCompraPropia(
    usuarioId: string,
    ventaId: string,
  ): Promise<Venta> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    const venta = await this.ventas.buscarDelCliente(ventaId, cliente.id);
    if (!venta) throw compraNoEncontrada();
    return venta;
  }

  private async diasDeRetiro() {
    const ahora = new Date();
    const [tramos, periodos] = await Promise.all([
      this.configuracion.horariosDeAtencion(),
      this.configuracion.periodosNoLaborablesDesde(fechaLocalISO(ahora)),
    ]);
    return calcularDiasDeRetiro(tramos, periodos, ahora);
  }

  /** El día y la hora elegidos tienen que ser de los que se ofrecen: se vuelve a calcular acá. */
  private async validarRetiro(datos: IniciarCompraDto): Promise<Date> {
    const dias = await this.diasDeRetiro();
    // Un día en que ya no queda ninguna hora (hoy, después de cerrar) tampoco se puede elegir.
    const dia = dias.find((d) => d.fecha === datos.fecha && d.horas.length > 0);
    if (!dia) {
      throw new ErrorDeCampo(
        'fecha',
        'Elegí un día en que atendemos, dentro de los próximos días.',
      );
    }
    if (!dia.horas.includes(datos.hora)) {
      throw new ErrorDeCampo(
        'hora',
        'Elegí una hora dentro de nuestro horario de atención.',
      );
    }
    return instanteLocal(datos.fecha, datos.hora);
  }

  private armarVista(venta: Venta, minutosEsperaPago: number): CompraVista {
    const pago = venta.pago;
    const esperando = pago?.estado === EstadoPago.PendienteConfirmacion;
    const limite =
      esperando && pago
        ? new Date(pago.fechaHora.getTime() + minutosEsperaPago * 60_000)
        : null;
    return {
      id: venta.id,
      numeroVenta: venta.numeroVenta,
      estado: venta.estado,
      montoTotal: venta.montoTotal,
      descuentoCupon: venta.montoDescuentoCupon,
      fechaHora: venta.fechaHora,
      fechaHoraRetiro: venta.fechaHoraRetiro,
      fechaHoraRetiroEfectivo: venta.fechaHoraRetiroEfectivo,
      items: venta.detalles.map((d) => ({
        nombre: d.producto.nombre,
        presentacion: d.modalidad.nombre,
        cantidad: d.cantidad,
        precioUnitario: d.precioUnitario,
        subtotal: multiplicarMonto(d.precioUnitario, d.cantidad),
      })),
      pago: pago ? { estado: pago.estado, medio: pago.medioPago.nombre } : null,
      confirmacionPendienteHasta: limite,
      esperandoConfirmacion: limite !== null && Date.now() < limite.getTime(),
    };
  }
}

function lineasConCupon(lineas: LineaDelCarrito[]) {
  return lineas.map((l) => ({
    modalidadId: l.modalidadId,
    categoriaId: l.categoriaId,
    cantidad: l.cantidad,
    precioUnitario: l.precioUnitario,
  }));
}
