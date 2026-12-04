import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeCampos,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import {
  formatearMonto,
  multiplicarMonto,
  sumarMontos,
} from '../../../common/utils/dinero';
import { fechaLocalISO } from '../../../common/utils/fechas';
import {
  LIMITE_POR_DEFECTO,
  type Pagina,
} from '../../../common/utils/paginacion';
import { ClientesService } from '../../clientes/clientes.service';
import {
  EstadoCliente,
  type Cliente,
} from '../../clientes/entities/cliente.entity';
import type { ModalidadProducto } from '../../inventario-catalogo/productos/entities/modalidad-producto.entity';
import { TipoProducto } from '../../inventario-catalogo/productos/entities/producto.entity';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import {
  StockVidrieraService,
  type Consumo,
  type Faltante,
} from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import { ETIQUETAS_TIPO_PAGO } from '../../pedidos-produccion/pedidos/pedidos.opciones';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import {
  aplicado,
  type CuponAplicado,
  CuponesService,
  type CuponVigente,
} from '../../reportes-automatizaciones/automatizaciones/campana-reactivacion/cupones.service';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { Persona } from '../../seguridad-acceso/empleados/entities/persona.entity';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import { calcularVuelto } from '../pagos/cobros.calculos';
import { NombreMedioPago } from '../pagos/entities/medio-pago.entity';
import { PagosService } from '../pagos/pagos.service';
import {
  CanalOrigenVenta,
  EstadoVenta,
  type Venta,
} from '../ventas/entities/venta.entity';
import {
  calcularDescuento,
  calcularSubtotal,
  descuentoDeLaVenta,
} from '../ventas/ventas.calculos';
import { VentasService } from '../ventas/ventas.service';
import type { BuscarCobrosDePedidosDto } from './dto/buscar-cobros-de-pedidos.dto';
import type { BuscarVentasDto } from './dto/buscar-ventas.dto';
import type { CalcularVentaDto } from './dto/calcular-venta.dto';
import type { DatosVentaDto } from './dto/datos-venta.dto';
import type { RegistrarVentaDto } from './dto/registrar-venta.dto';
import type {
  CatalogoDelMostrador,
  CobroDePedidoResumen,
  ComprobanteDeVenta,
  LineaDeVenta,
  VentaCalculada,
  VentaResumen,
} from './dto/respuesta-venta.dto';

const ventaNoEncontrada = () =>
  new ErrorDeNegocio('No encontramos esa venta.', 404, 'NO_ENCONTRADO');

const SIN_DESCUENTO_EMPLEADO =
  'No tenés habilitado aplicar descuentos. Pedile al Administrador que lo configure en Parámetros.';
const VENTA_ONLINE_NO_ANULABLE =
  'Las compras de la tienda online no se anulan desde el mostrador: el cliente ya las pagó por billetera virtual.';

const CUPON_Y_DESCUENTO =
  'El cupón no se suma al descuento del mostrador: usá uno de los dos.';

const VENTA_EN_CIERRE =
  'Esta venta pertenece a un cierre de caja ya realizado: no se puede anular.';

function nombreDe(persona: Pick<Persona, 'nombre' | 'apellido'>): string {
  return `${persona.nombre} ${persona.apellido}`;
}

/** Una línea ya resuelta: la presentación vendible con su producto y la cantidad pedida. */
interface LineaResuelta {
  /** Posición en lo que mandó el operador, para marcar el error en esa línea. */
  indices: number[];
  modalidad: ModalidadProducto;
  cantidad: number;
}

/** La venta armada y calculada, lista para mostrarse o para guardarse. */
interface VentaPreparada {
  lineas: LineaResuelta[];
  subtotal: number;
  descuento: { porcentaje: number; motivo: string } | null;
  montoDescuento: number;
  /** El cupón de la campaña y cuánto descuenta; nulo si no se usa. */
  cupon: { vigente: CuponVigente; monto: number } | null;
  total: number;
  cliente: Cliente | null;
}

/**
 * Las ventas de mostrador: Registrar Venta en Vidriera, Buscar Venta Histórica y Anular Venta.
 * El sistema no cobra: registra lo que el operador ya recibió.
 */
@Injectable()
export class VentasMostradorService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly productos: ProductosService,
    private readonly stock: StockVidrieraService,
    private readonly ventas: VentasService,
    private readonly pagos: PagosService,
    private readonly clientes: ClientesService,
    private readonly pedidos: PedidosService,
    private readonly configuracion: ConfiguracionService,
    private readonly usuarios: UsuariosService,
    private readonly cupones: CuponesService,
  ) {}

  /** Los productos de vidriera que se pueden vender hoy, con sus presentaciones y su stock. */
  async catalogo(): Promise<CatalogoDelMostrador> {
    const productos = await this.productos.listarActivosDeVidriera();
    const unidades = await this.stock.unidadesDisponibles(productos);
    const categorias = new Map<string, string>();
    productos.forEach((p) =>
      categorias.set(p.categoria.id, p.categoria.nombre),
    );
    return {
      productos: productos.map((producto) => {
        const disponibles = unidades.get(producto.id) ?? 0;
        return {
          id: producto.id,
          nombre: producto.nombre,
          categoria: {
            id: producto.categoria.id,
            nombre: producto.categoria.nombre,
          },
          unidadBase: producto.unidadBase,
          unidadesDisponibles: disponibles,
          presentaciones: producto.modalidades.map((m) => ({
            id: m.id,
            nombre: m.nombre,
            precio: m.precioVenta,
            unidadesBase: m.unidadesBase,
            maximo: Math.floor(disponibles / m.unidadesBase),
          })),
        };
      }),
      categorias: [...categorias].map(([id, nombre]) => ({ id, nombre })),
    };
  }

  /** Calcula la venta sin guardar nada: totales, descuento y, si se indica, el vuelto. */
  async calcular(
    usuario: UsuarioAutenticado,
    datos: CalcularVentaDto,
  ): Promise<VentaCalculada> {
    const venta = await this.preparar(usuario, datos);
    this.exigirStock(
      venta.lineas,
      await this.stock.verificar(consumos(venta.lineas)),
    );

    let vuelto: number | null = null;
    let montoFaltante: number | null = null;
    if (datos.montoRecibido !== undefined) {
      const diferencia = sumarMontos([datos.montoRecibido, -venta.total]);
      if (diferencia >= 0) vuelto = diferencia;
      else montoFaltante = -diferencia;
    }
    return {
      lineas: venta.lineas.map(aLineaDeVenta),
      subtotal: venta.subtotal,
      porcentajeDescuento: venta.descuento?.porcentaje ?? null,
      montoDescuento: venta.montoDescuento,
      cupon: venta.cupon
        ? aplicado(venta.cupon.vigente, venta.cupon.monto)
        : null,
      total: venta.total,
      cliente: venta.cliente
        ? { id: venta.cliente.id, nombre: nombreDe(venta.cliente.persona) }
        : null,
      montoRecibido: datos.montoRecibido ?? null,
      vuelto,
      montoFaltante,
    };
  }

  /**
   * Registra la venta: revalida todo, descuenta el stock de vidriera con las filas bloqueadas y
   * deja asentado el pago. Si algo cambió desde que se calculó, no se guarda nada.
   */
  async registrar(
    usuario: UsuarioAutenticado,
    datos: RegistrarVentaDto,
  ): Promise<ComprobanteDeVenta> {
    const ahora = new Date();
    return this.dataSource.transaction(async (manager) => {
      const venta = await this.preparar(usuario, datos);
      if (venta.total !== datos.totalInformado) {
        throw new ErrorDeNegocio(
          `El total de la venta cambió: ahora es ${formatearMonto(venta.total)}. Revisá la venta antes de confirmar.`,
          409,
        );
      }
      const { cobro } = datos;
      calcularVuelto(
        venta.total,
        cobro.medioPago,
        cobro.montoRecibido,
        'cobro.montoRecibido',
      );

      const faltantes = await this.stock.descontar(
        manager,
        consumos(venta.lineas),
      );
      // Lanzar el error deshace la transacción: el stock queda como estaba.
      this.exigirStock(venta.lineas, faltantes);

      const empleadoId = await this.personaDelUsuario(usuario.id);
      const registrada = await this.ventas.registrarMostrador(manager, {
        clienteId: venta.cliente?.id ?? null,
        empleadoId,
        montoTotal: venta.total,
        ahora,
        descuento: venta.descuento
          ? { ...venta.descuento, operadorId: usuario.id }
          : null,
        montoDescuentoCupon: venta.cupon?.monto ?? null,
        lineas: venta.lineas.map((l) => ({
          productoId: l.modalidad.producto.id,
          modalidadId: l.modalidad.id,
          cantidad: l.cantidad,
          precioUnitario: l.modalidad.precioVenta,
        })),
      });
      if (venta.cupon) {
        await this.cupones.vincular(
          manager,
          venta.cupon.vigente.id,
          registrada.id,
          ahora,
        );
      }
      await this.pagos.registrarPagoDeVenta(manager, {
        ventaId: registrada.id,
        monto: venta.total,
        medio: cobro.medioPago,
        montoRecibido:
          cobro.medioPago === NombreMedioPago.Efectivo
            ? (cobro.montoRecibido as number)
            : null,
        comprobante: cobro.comprobante || null,
        ahora,
      });
      if (venta.cliente) {
        await this.clientes.registrarUltimaCompra(
          venta.cliente.id,
          fechaLocalISO(ahora),
          manager,
        );
      }
      return this.comprobante(registrada.id, manager);
    });
  }

  async buscar(filtros: BuscarVentasDto): Promise<Pagina<VentaResumen>> {
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? LIMITE_POR_DEFECTO;
    if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta) {
      throw new ErrorDeCampo(
        'hasta',
        'La fecha "hasta" no puede ser anterior a la fecha "desde".',
      );
    }
    const { filas, total } = await this.ventas.buscarMostrador({
      numero: filtros.numero,
      cliente: filtros.cliente || undefined,
      desde: filtros.desde,
      hasta: filtros.hasta,
      estado: filtros.estado,
      canal: filtros.canal,
      pagina,
      limite,
    });
    return {
      items: filas.map((venta) => ({
        id: venta.id,
        numeroVenta: venta.numeroVenta,
        fechaHora: venta.fechaHora,
        cliente: venta.cliente ? nombreDe(venta.cliente.persona) : null,
        total: venta.montoTotal,
        medioPago: venta.pago?.medioPago.nombre ?? null,
        estado: venta.estado,
        canalOrigen: venta.canalOrigen,
      })),
      total,
      pagina,
      limite,
    };
  }

  /** Los cobros de los pedidos personalizados (señas y saldos), para verlos junto a las ventas. */
  async buscarCobrosDePedidos(
    filtros: BuscarCobrosDePedidosDto,
  ): Promise<Pagina<CobroDePedidoResumen>> {
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? LIMITE_POR_DEFECTO;
    if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta) {
      throw new ErrorDeCampo(
        'hasta',
        'La fecha "hasta" no puede ser anterior a la fecha "desde".',
      );
    }
    const { filas, total } = await this.pagos.buscarCobrosDePedidos({
      numero: filtros.numero,
      cliente: filtros.cliente || undefined,
      desde: filtros.desde,
      hasta: filtros.hasta,
      concepto: filtros.concepto,
      pagina,
      limite,
    });
    return {
      items: filas.map((pago) => {
        const pedido = pago.pedido as NonNullable<typeof pago.pedido>;
        return {
          id: pago.id,
          fechaHora: pago.fechaHora,
          pedidoId: pedido.id,
          numeroPedido: pedido.numeroPedido,
          cliente: nombreDe(pedido.cliente.persona),
          concepto: pago.tipo,
          conceptoEtiqueta: ETIQUETAS_TIPO_PAGO[pago.tipo],
          medioPago: pago.medioPago.nombre,
          monto: pago.monto,
        };
      }),
      total,
      pagina,
      limite,
    };
  }

  /** El comprobante de una venta del mostrador o de una compra online ya pagada. */
  detalle(id: string): Promise<ComprobanteDeVenta> {
    return this.comprobante(id);
  }

  /** El cliente retiró su compra online en el local: queda como retirada en su historial. */
  async marcarRetirada(id: string): Promise<ComprobanteDeVenta> {
    await this.ventas.marcarRetirada(id);
    return this.comprobante(id);
  }

  /**
   * Anula una venta del mostrador: la marca como anulada, devuelve los productos a la vidriera
   * y recalcula la última compra del cliente. No se puede si ya entró en un cierre de caja.
   */
  async anular(id: string): Promise<ComprobanteDeVenta> {
    return this.dataSource.transaction(async (manager) => {
      const venta = await this.ventas.bloquearMostrador(manager, id);
      if (!venta) throw ventaNoEncontrada();
      if (venta.estado === EstadoVenta.Anulada) {
        throw new ErrorDeNegocio('Esta venta ya está anulada.', 409);
      }
      // Con el pago bloqueado, un cierre de caja en curso no puede incluir esta venta a medias.
      const pago = await this.pagos.bloquearDeVenta(manager, id);
      if (pago?.cierreCaja) throw new ErrorDeNegocio(VENTA_EN_CIERRE, 409);

      await this.ventas.marcarAnulada(manager, id);
      // Si se usó un cupón de la campaña, vuelve a estar disponible mientras no venza.
      await this.cupones.liberar(manager, id);
      await this.stock.reponer(
        manager,
        venta.detalles.map((d) => ({
          producto: d.producto,
          unidades: d.cantidad * d.modalidad.unidadesBase,
        })),
      );
      if (venta.cliente) {
        await this.recalcularUltimaCompra(venta.cliente.id, manager);
      }
      return this.comprobante(id, manager);
    });
  }

  /**
   * Arma y calcula la venta: presentaciones vendibles, cliente activo y descuento permitido.
   * Las líneas repetidas de una misma presentación se juntan en una.
   */
  private async preparar(
    usuario: UsuarioAutenticado,
    datos: DatosVentaDto,
  ): Promise<VentaPreparada> {
    const ids = [...new Set(datos.items.map((i) => i.modalidadId))];
    const vendibles = new Map(
      (await this.productos.buscarPresentacionesVendibles(ids)).map((m) => [
        m.id,
        m,
      ]),
    );

    const noDisponibles: Record<string, string[]> = {};
    const lineas = new Map<string, LineaResuelta>();
    datos.items.forEach((item, indice) => {
      const modalidad = vendibles.get(item.modalidadId);
      if (!modalidad) {
        noDisponibles[`items.${indice}.modalidadId`] = [
          'Este producto ya no está disponible para la venta.',
        ];
        return;
      }
      const linea = lineas.get(modalidad.id);
      if (linea) {
        linea.cantidad += item.cantidad;
        linea.indices.push(indice);
      } else {
        lineas.set(modalidad.id, {
          indices: [indice],
          modalidad,
          cantidad: item.cantidad,
        });
      }
    });
    if (Object.keys(noDisponibles).length > 0) {
      throw new ErrorDeCampos(noDisponibles);
    }

    const codigoCupon = datos.codigoCupon?.trim() || null;
    if (codigoCupon && datos.porcentajeDescuento != null) {
      throw new ErrorDeCampo('codigoCupon', CUPON_Y_DESCUENTO);
    }
    const vigente = codigoCupon
      ? await this.cupones.porCodigo(codigoCupon)
      : null;
    const cliente = await this.clienteDeLaVenta(datos.clienteId, vigente);
    const descuento = await this.descuentoPermitido(usuario, datos);

    const resueltas = [...lineas.values()];
    const subtotal = calcularSubtotal(
      resueltas.map((l) => ({
        cantidad: l.cantidad,
        precioUnitario: l.modalidad.precioVenta,
      })),
    );
    const montoDescuento = calcularDescuento(subtotal, descuento?.porcentaje);
    const cupon = vigente
      ? {
          vigente,
          monto: (
            await this.cupones.exigirDescuento(
              vigente,
              resueltas.map((l) => ({
                modalidadId: l.modalidad.id,
                categoriaId: l.modalidad.producto.categoria.id,
                cantidad: l.cantidad,
                precioUnitario: l.modalidad.precioVenta,
              })),
              'codigoCupon',
            )
          ).total,
        }
      : null;
    return {
      lineas: resueltas,
      subtotal,
      descuento,
      montoDescuento,
      cupon,
      total: sumarMontos([subtotal, -montoDescuento, -(cupon?.monto ?? 0)]),
      cliente,
    };
  }

  /**
   * El cliente de la venta. Con cupón, es el dueño del cupón: si el operador eligió a otro, se
   * avisa; si no eligió a nadie, la venta queda a nombre del dueño del cupón.
   */
  private async clienteDeLaVenta(
    clienteId: string | undefined,
    cupon: CuponVigente | null,
  ): Promise<Cliente | null> {
    if (!cupon) return clienteId ? this.clienteActivo(clienteId) : null;
    if (clienteId && clienteId !== cupon.clienteId) {
      throw new ErrorDeCampo(
        'codigoCupon',
        `Este cupón es de ${cupon.cliente}: elegí a ese cliente o quitá el cupón.`,
      );
    }
    const cliente = await this.clientes.buscarConPersona(cupon.clienteId);
    if (!cliente || cliente.estado !== EstadoCliente.Activo) {
      throw new ErrorDeCampo(
        'codigoCupon',
        `El cliente de este cupón (${cupon.cliente}) está dado de baja: no se puede usar.`,
      );
    }
    return cliente;
  }

  private async clienteActivo(id: string): Promise<Cliente> {
    const cliente = await this.clientes.buscarConPersona(id);
    if (!cliente) {
      throw new ErrorDeCampo('clienteId', 'No encontramos ese cliente.');
    }
    if (cliente.estado !== EstadoCliente.Activo) {
      throw new ErrorDeCampo(
        'clienteId',
        'Este cliente está dado de baja. Elegí otro o seguí la venta como consumidor final.',
      );
    }
    return cliente;
  }

  /** El Administrador puede aplicar cualquier descuento; el Empleado, hasta el tope configurado. */
  private async descuentoPermitido(
    usuario: UsuarioAutenticado,
    datos: DatosVentaDto,
  ): Promise<{ porcentaje: number; motivo: string } | null> {
    const porcentaje = datos.porcentajeDescuento;
    if (porcentaje == null) return null;
    if (usuario.rol !== NombreRol.Administrador) {
      const { porcentajeDescuentoMaximoEmpleado: tope } =
        await this.configuracion.obtener();
      if (tope <= 0) {
        throw new ErrorDeCampo('porcentajeDescuento', SIN_DESCUENTO_EMPLEADO);
      }
      if (porcentaje > tope) {
        throw new ErrorDeCampo(
          'porcentajeDescuento',
          `Podés aplicar un descuento de hasta ${tope}%.`,
        );
      }
    }
    return { porcentaje, motivo: datos.motivoDescuento as string };
  }

  /** Si algún producto no tiene stock suficiente, marca cada línea afectada y no deja seguir. */
  private exigirStock(lineas: LineaResuelta[], faltantes: Faltante[]): void {
    if (faltantes.length === 0) return;
    const porProducto = new Map(faltantes.map((f) => [f.productoId, f]));
    const errores: Record<string, string[]> = {};
    for (const linea of lineas) {
      const producto = linea.modalidad.producto;
      const mensaje =
        producto.tipoProducto === TipoProducto.Elaborado
          ? mensajeElaborado(porProducto.get(producto.id), producto)
          : producto.componentes.some((c) => porProducto.has(c.componente.id))
            ? `No alcanza el stock de lo que lleva ${producto.nombre}.`
            : undefined;
      if (mensaje) {
        linea.indices.forEach(
          (i) => (errores[`items.${i}.cantidad`] = [mensaje]),
        );
      }
    }
    throw new ErrorDeCampos(errores);
  }

  private async personaDelUsuario(usuarioId: string): Promise<string> {
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    if (!usuario) throw new ErrorDeNegocio('Tu sesión venció.', 401);
    return usuario.persona.id;
  }

  /** La última compra válida del cliente, ahora que una de sus ventas se anuló. */
  private async recalcularUltimaCompra(
    clienteId: string,
    manager: EntityManager,
  ): Promise<void> {
    const fechas = (
      await Promise.all([
        this.ventas.ultimaCompraDelCliente(clienteId, manager),
        this.pedidos.ultimaSenaDelCliente(clienteId, manager),
      ])
    ).filter((f): f is Date => f !== null);
    const ultima =
      fechas.length > 0
        ? new Date(Math.max(...fechas.map((f) => new Date(f).getTime())))
        : null;
    await this.clientes.registrarUltimaCompra(
      clienteId,
      ultima ? fechaLocalISO(ultima) : null,
      manager,
    );
  }

  private async comprobante(
    id: string,
    manager?: EntityManager,
  ): Promise<ComprobanteDeVenta> {
    const venta = await this.ventas.detalleMostrador(id, manager);
    if (!venta) throw ventaNoEncontrada();
    const cupon = await this.cupones.deLaVenta(
      venta.id,
      venta.montoDescuentoCupon,
      manager,
    );
    return armarComprobante(venta, cupon);
  }
}

function consumos(lineas: LineaResuelta[]): Consumo[] {
  return lineas.map((l) => ({
    producto: l.modalidad.producto,
    unidades: l.cantidad * l.modalidad.unidadesBase,
  }));
}

function mensajeElaborado(
  faltante: Faltante | undefined,
  producto: { nombre: string; unidadBase: string },
): string | undefined {
  if (!faltante) return undefined;
  return faltante.disponibles === 0
    ? `No queda stock de ${producto.nombre}.`
    : `No alcanza el stock de ${producto.nombre}: quedan ${faltante.disponibles} (${producto.unidadBase}) y la venta necesita ${faltante.necesarias}.`;
}

function aLineaDeVenta(linea: LineaResuelta): LineaDeVenta {
  return {
    modalidadId: linea.modalidad.id,
    producto: linea.modalidad.producto.nombre,
    presentacion: linea.modalidad.nombre,
    cantidad: linea.cantidad,
    precioUnitario: linea.modalidad.precioVenta,
    subtotal: multiplicarMonto(linea.modalidad.precioVenta, linea.cantidad),
  };
}

function armarComprobante(
  venta: Venta,
  cupon: CuponAplicado | null,
): ComprobanteDeVenta {
  const pago = venta.pago;
  const anulada = venta.estado === EstadoVenta.Anulada;
  const enCierre = Boolean(pago?.cierreCaja);
  const online = venta.canalOrigen === CanalOrigenVenta.Online;
  return {
    id: venta.id,
    numeroVenta: venta.numeroVenta,
    fechaHora: venta.fechaHora,
    estado: venta.estado,
    canalOrigen: venta.canalOrigen,
    fechaHoraRetiro: online ? venta.fechaHoraRetiro : null,
    fechaHoraRetiroEfectivo: venta.fechaHoraRetiroEfectivo,
    retirable: online && venta.estado === EstadoVenta.PagadoPendienteDeRetiro,
    cliente: venta.cliente
      ? { id: venta.cliente.id, nombre: nombreDe(venta.cliente.persona) }
      : null,
    atendidoPor: venta.empleado ? nombreDe(venta.empleado.persona) : null,
    lineas: venta.detalles.map((d) => ({
      modalidadId: d.modalidad.id,
      producto: d.producto.nombre,
      presentacion: d.modalidad.nombre,
      cantidad: d.cantidad,
      precioUnitario: d.precioUnitario,
      subtotal: multiplicarMonto(d.precioUnitario, d.cantidad),
    })),
    subtotal: calcularSubtotal(venta.detalles),
    porcentajeDescuento: venta.porcentajeDescuento,
    // Lo que descontó el mostrador: el cupón se informa aparte (no se suman).
    montoDescuento: sumarMontos([
      descuentoDeLaVenta(venta),
      -(venta.montoDescuentoCupon ?? 0),
    ]),
    cupon,
    motivoDescuento: venta.motivoDescuento,
    autorizoDescuento: venta.operadorDescuento
      ? nombreDe(venta.operadorDescuento.persona)
      : null,
    total: venta.montoTotal,
    pago: pago
      ? {
          medio: pago.medioPago.nombre,
          montoRecibido: pago.montoRecibido,
          vuelto:
            pago.montoRecibido === null
              ? 0
              : sumarMontos([pago.montoRecibido, -pago.monto]),
          comprobante: pago.comprobante,
        }
      : null,
    anulable: !online && !anulada && !enCierre,
    motivoNoAnulable: online
      ? VENTA_ONLINE_NO_ANULABLE
      : anulada
        ? 'Esta venta ya está anulada.'
        : enCierre
          ? VENTA_EN_CIERRE
          : null,
  };
}
