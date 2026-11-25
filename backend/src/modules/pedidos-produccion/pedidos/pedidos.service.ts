import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  EntityManager,
  In,
  IsNull,
  LessThan,
  Not,
  Repository,
} from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { instanteLocal, sumarDias } from '../../../common/utils/fechas';
import type { Cliente } from '../../clientes/entities/cliente.entity';
import type { ModalidadProducto } from '../../inventario-catalogo/productos/entities/modalidad-producto.entity';
import type { Producto } from '../../inventario-catalogo/productos/entities/producto.entity';
import type {
  CompraDeCliente,
  UnidadesPorCategoria,
} from '../../punto-venta/ventas/ventas.service';
import type { Usuario } from '../../seguridad-acceso/empleados/entities/usuario.entity';
import type { OrdenDeProduccion } from '../produccion/entities/orden-de-produccion.entity';
import { ProduccionService } from '../produccion/produccion.service';
import type {
  Cubierta,
  TipoPedido,
} from '../solicitudes-negocio/entities/solicitud-pedido-online.entity';
import { CambioEstadoPedido } from './entities/cambio-estado-pedido.entity';
import { DetallePedido } from './entities/detalle-pedido.entity';
import {
  EstadoPedido,
  NombreEstadoPedido,
} from './entities/estado-pedido.entity';
import { EstimacionCostoTorta } from './entities/estimacion-costo-torta.entity';
import { CanalOrigenPedido, Pedido } from './entities/pedido.entity';
import { PisoTorta } from './entities/piso-torta.entity';
import {
  calcularFechaLimiteCancelacion,
  calcularSaldoPendiente,
} from './pedidos.calculos';
import type { DesgloseDeTorta } from '../solicitudes-negocio/solicitudes.calculos';
import { ReservasInsumoService } from '../../inventario-catalogo/insumos/reservas-insumo.service';
import { InsumosDelPedidoService } from './insumos-del-pedido.service';

/** El desglose del precio de la torta que calculó el sistema, con los valores vigentes. */
export type DatosDeEstimacion = DesgloseDeTorta;

/** Un piso de la torta tal como lo cargó el operador. */
export interface DatosDePiso {
  forma: PisoTorta['forma'];
  formaPersonalizada: string | null;
  pesoKg: number;
  sabor: PisoTorta['sabor'];
  saborPersonalizado: string | null;
  relleno: PisoTorta['relleno'];
  rellenoPersonalizado: string | null;
}

/** Lo que hace falta para guardar un pedido tomado en el local, con la seña ya cobrada. */
export interface DatosPedidoPresencial {
  clienteId: string;
  tipoPedido: TipoPedido;
  cubierta: Cubierta | null;
  tematica: string | null;
  dedicatoria: string | null;
  fechaEntregaComprometida: Date;
  montoTotal: number;
  montoSena: number;
  porcentajeSena: number;
  /** El plazo de cancelación vigente para su tipo. */
  plazoCancelacionHoras: number;
  /** Solo si el pedido incluye una torta. */
  estimacion: DatosDeEstimacion | null;
  pisos: DatosDePiso[];
  /** Los productos de la mesa dulce, con el precio vigente al tomar el pedido. */
  lineas: {
    productoId: string;
    modalidadId: string;
    cantidad: number;
    precioUnitario: number;
  }[];
  /** Quién tomó el pedido. */
  usuarioId: string;
  ahora: Date;
}

/**
 * Lo que hace falta para guardar el pedido que el cliente compra en la tienda: queda apartado
 * (con sus insumos reservados) mientras paga la seña, y nace "Señado" cuando se acredita.
 */
export interface DatosPedidoOnline extends Omit<
  DatosPedidoPresencial,
  'usuarioId'
> {
  imagenesReferencia: string[];
  /** Hasta cuándo se espera el pago de la seña; pasado ese momento, el pedido se descarta. */
  fechaLimiteSena: Date;
  /** El usuario del cliente que lo compra. */
  usuarioId: string;
}

/** Lo que distingue a cada forma de crear un pedido. */
interface ComoNace {
  estado: EstadoPedido;
  canalOrigen: CanalOrigenPedido;
  imagenesReferencia: string[];
  fechaLimiteSena: Date | null;
  fechaAcreditacionSena: Date | null;
}

/** Los estados que ocupan lugar en la semana de producción: todos menos el cancelado. */
const ESTADOS_QUE_OCUPAN_LA_SEMANA: NombreEstadoPedido[] = [
  NombreEstadoPedido.PendienteDeSena,
  NombreEstadoPedido.Senado,
  NombreEstadoPedido.EnProduccion,
  NombreEstadoPedido.ListoParaEntrega,
  NombreEstadoPedido.Entregado,
];

/** Por qué se cancela un pedido cuya seña no se pagó a tiempo. */
export const MOTIVO_SENA_IMPAGA = 'No se pagó la seña a tiempo.';
export const MOTIVO_DESISTIMIENTO =
  'El cliente canceló el pedido antes de pagar la seña.';
export const MOTIVO_CANCELACION_CON_SENA =
  'El cliente canceló el pedido. La seña no se reintegra.';

/** Qué pasó al intentar acreditar la seña de un pedido. */
export interface ResultadoAcreditacion {
  /** Falso si el pedido ya no esperaba la seña (se canceló o ya estaba señado). */
  acreditada: boolean;
  /** El pedido con su cliente, su estado y su estimación. */
  pedido: Pedido;
  /** La orden de producción que se generó; nula si no se acreditó. */
  orden: OrdenDeProduccion | null;
}

/** Los estados en los que un pedido sigue en curso: cuenta para el límite de pedidos del cliente. */
const ESTADOS_TERMINADOS: NombreEstadoPedido[] = [
  NombreEstadoPedido.Entregado,
  NombreEstadoPedido.Cancelado,
];

/** Los pedidos personalizados: su creación, su estado y su consulta. */
@Injectable()
export class PedidosService {
  constructor(
    @InjectRepository(Pedido) private readonly pedidos: Repository<Pedido>,
    private readonly produccion: ProduccionService,
    private readonly insumosDelPedido: InsumosDelPedidoService,
    private readonly reservas: ReservasInsumoService,
  ) {}

  /**
   * Guarda un pedido tomado en el local: como la seña se cobra en el mismo acto, nace "Señado",
   * con su estimación, el registro del estado (con quien lo tomó) y su orden de producción.
   * El cobro de la seña lo registra quien llama, dentro de la misma transacción.
   */
  async crearPresencial(
    manager: EntityManager,
    datos: DatosPedidoPresencial,
  ): Promise<{ pedido: Pedido; orden: OrdenDeProduccion }> {
    const guardado = await this.guardarNuevo(manager, datos, {
      estado: await this.estado(manager, NombreEstadoPedido.Senado),
      canalOrigen: CanalOrigenPedido.Presencial,
      imagenesReferencia: [],
      fechaLimiteSena: null,
      fechaAcreditacionSena: datos.ahora,
    });
    const pedido = await this.cargarCompleto(manager, guardado.id);
    const orden = await this.produccion.crearOrden(
      manager,
      pedido,
      datos.ahora,
    );
    return { pedido, orden };
  }

  /**
   * Guarda el pedido que el cliente compra en la tienda, apartado mientras paga la seña: con sus
   * insumos reservados, pero sin mostrarse en ningún listado. Cuando se acredita la seña pasa a
   * "Señado" (ver acreditarSena); si no se paga a tiempo, se descarta sin dejar rastro.
   */
  async crearApartado(
    manager: EntityManager,
    datos: DatosPedidoOnline,
  ): Promise<Pedido> {
    const guardado = await this.guardarNuevo(manager, datos, {
      estado: await this.estado(manager, NombreEstadoPedido.PendienteDeSena),
      canalOrigen: CanalOrigenPedido.Online,
      imagenesReferencia: datos.imagenesReferencia,
      fechaLimiteSena: datos.fechaLimiteSena,
      fechaAcreditacionSena: null,
    });
    return this.cargarCompleto(manager, guardado.id);
  }

  /**
   * Frena a quien quiera tomarle otro pedido personalizado al mismo cliente al mismo tiempo, hasta
   * que termine la transacción: así dos pedidos simultáneos no pasan el límite por cliente.
   */
  async bloquearAlCliente(
    manager: EntityManager,
    clienteId: string,
  ): Promise<void> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      `pedido-personalizado:${clienteId}`,
    ]);
  }

  /** Si el pedido está apartado: el cliente lo compró en la tienda y todavía no se acreditó la seña. */
  esApartado(pedidoId: string): Promise<boolean> {
    return this.pedidos.exists({
      where: {
        id: pedidoId,
        estado: { nombre: NombreEstadoPedido.PendienteDeSena },
        solicitud: IsNull(),
      },
    });
  }

  /** Los pedidos apartados del cliente: los que está pagando (o dejó sin pagar). */
  async apartadosDelCliente(
    manager: EntityManager,
    clienteId: string,
  ): Promise<string[]> {
    const pedidos = await manager.getRepository(Pedido).find({
      where: {
        cliente: { id: clienteId },
        estado: { nombre: NombreEstadoPedido.PendienteDeSena },
        solicitud: IsNull(),
      },
      select: { id: true },
    });
    return pedidos.map((pedido) => pedido.id);
  }

  /**
   * Toma un pedido apartado para descartarlo: lo bloquea y verifica que siga apartado (puede haberse
   * pagado en el medio) y, salvo que se pida lo contrario, que se haya pasado la espera del pago.
   * Devuelve falso si ya no corresponde descartarlo.
   */
  async tomarApartadoParaDescartar(
    manager: EntityManager,
    pedidoId: string,
    ahora: Date,
    aunqueNoHayaVencido: boolean,
  ): Promise<boolean> {
    const bloqueado = await this.bloquear(manager, pedidoId);
    if (bloqueado.estado.nombre !== NombreEstadoPedido.PendienteDeSena) {
      return false;
    }
    const sinSolicitud = await manager
      .getRepository(Pedido)
      .exists({ where: { id: pedidoId, solicitud: IsNull() } });
    if (!sinSolicitud) return false;
    if (aunqueNoHayaVencido) return true;
    return (
      bloqueado.fechaLimiteSena !== null && bloqueado.fechaLimiteSena < ahora
    );
  }

  /**
   * Borra un pedido apartado que no se pagó, con sus pisos, su mesa dulce, su estimación y sus
   * reservas de insumos (que así quedan libres). Antes, quien llama tiene que haberlo tomado con
   * tomarApartadoParaDescartar y haber quitado sus pagos sin completar.
   */
  async eliminarApartado(
    manager: EntityManager,
    pedidoId: string,
  ): Promise<void> {
    await this.reservas.eliminarDelPedido(manager, pedidoId);
    await manager.getRepository(Pedido).delete(pedidoId);
  }

  /** El cliente reintenta pagar la seña de un pedido apartado: se le da de nuevo toda la espera. */
  async extenderApartado(
    manager: EntityManager,
    pedidoId: string,
    hasta: Date,
  ): Promise<void> {
    await manager
      .getRepository(Pedido)
      .update(
        { id: pedidoId, solicitud: IsNull() },
        { fechaLimiteSena: hasta },
      );
  }

  /** Crea el pedido con sus pisos y su mesa dulce, su estimación, sus reservas y su primer estado. */
  private async guardarNuevo(
    manager: EntityManager,
    datos: DatosPedidoPresencial | DatosPedidoOnline,
    como: ComoNace,
  ): Promise<Pedido> {
    const { ahora } = datos;
    const repositorio = manager.getRepository(Pedido);
    const guardado = await repositorio.save(
      repositorio.create({
        fechaPedido: ahora,
        fechaEntregaComprometida: datos.fechaEntregaComprometida,
        canalOrigen: como.canalOrigen,
        tipoPedido: datos.tipoPedido,
        cubierta: datos.cubierta,
        tematica: datos.tematica,
        dedicatoria: datos.dedicatoria,
        notasProduccion: null,
        imagenesReferencia: como.imagenesReferencia,
        montoTotal: datos.montoTotal,
        porcentajeSena: datos.porcentajeSena,
        plazoCancelacionHoras: datos.plazoCancelacionHoras,
        montoSena: datos.montoSena,
        fechaLimiteSena: como.fechaLimiteSena,
        fechaAcreditacionSena: como.fechaAcreditacionSena,
        notaParaCliente: null,
        motivoCancelacion: null,
        cliente: { id: datos.clienteId } as Cliente,
        estado: como.estado,
        solicitud: null,
        detalles: datos.lineas.map((linea) =>
          manager.getRepository(DetallePedido).create({
            cantidad: linea.cantidad,
            precioUnitario: linea.precioUnitario,
            producto: { id: linea.productoId } as Producto,
            modalidad: { id: linea.modalidadId } as ModalidadProducto,
          }),
        ),
        pisos: datos.pisos.map((piso, indice) =>
          manager
            .getRepository(PisoTorta)
            .create({ ...piso, numeroPiso: indice + 1 }),
        ),
      }),
    );

    if (datos.estimacion) {
      await manager.getRepository(EstimacionCostoTorta).save(
        manager.getRepository(EstimacionCostoTorta).create({
          ...datos.estimacion,
          fechaHora: ahora,
          pedido: { id: guardado.id } as Pedido,
          // La calcula el sistema: no la carga nadie.
          usuario: null,
        }),
      );
    }
    // Sin insumos suficientes, el pedido no se toma (se deshace todo).
    await this.insumosDelPedido.reservarAlCrear(manager, guardado.id);
    await this.registrarCambioDeEstado(
      manager,
      guardado.id,
      como.estado,
      datos.usuarioId,
      ahora,
    );
    return guardado;
  }

  /**
   * Cuántos pedidos (sin contar los cancelados) se retiran entre dos días `AAAA-MM-DD`, ambos
   * incluidos. Es la carga de esa semana para la capacidad, que solo es informativa.
   */
  contarConRetiroEntre(desde: string, hasta: string): Promise<number> {
    return this.pedidos.count({
      where: {
        estado: { nombre: In(ESTADOS_QUE_OCUPAN_LA_SEMANA) },
        fechaEntregaComprometida: Between(
          instanteLocal(desde, '00:00'),
          new Date(instanteLocal(sumarDias(hasta, 1), '00:00').getTime() - 1),
        ),
      },
    });
  }

  /**
   * Los pedidos señados, en producción o listos que se retiran entre dos días `AAAA-MM-DD`
   * (ambos incluidos), con su cliente: los que afecta un período no laborable.
   */
  listarActivosConRetiroEntre(desde: string, hasta: string): Promise<Pedido[]> {
    return this.pedidos.find({
      where: {
        estado: {
          nombre: In([
            NombreEstadoPedido.Senado,
            NombreEstadoPedido.EnProduccion,
            NombreEstadoPedido.ListoParaEntrega,
          ]),
        },
        fechaEntregaComprometida: Between(
          instanteLocal(desde, '00:00'),
          new Date(instanteLocal(sumarDias(hasta, 1), '00:00').getTime() - 1),
        ),
      },
      relations: { estado: true, cliente: { persona: true } },
      order: { fechaEntregaComprometida: 'ASC' },
    });
  }

  /**
   * Para el Reporte de Estado de Pedidos y Capacidad: los pedidos en los estados indicados que se
   * retiran entre dos días `AAAA-MM-DD` (ambos incluidos), de un cliente si se indica, con lo que
   * hace falta para describirlos. Del retiro más cercano al más lejano.
   */
  listarParaReporteDeCapacidad(
    desde: string,
    hasta: string,
    estados: NombreEstadoPedido[],
    clienteId?: string,
  ): Promise<Pedido[]> {
    return this.pedidos.find({
      where: {
        estado: { nombre: In(estados) },
        fechaEntregaComprometida: Between(
          instanteLocal(desde, '00:00'),
          new Date(instanteLocal(sumarDias(hasta, 1), '00:00').getTime() - 1),
        ),
        ...(clienteId ? { cliente: { id: clienteId } } : {}),
      },
      relations: {
        estado: true,
        cliente: { persona: true },
        pisos: true,
        detalles: true,
      },
      order: { fechaEntregaComprometida: 'ASC', numeroPedido: 'ASC' },
    });
  }

  /**
   * Para el reporte de ventas: los pedidos que pasaron a Entregado entre dos instantes, con sus
   * renglones (producto, categoría y presentación), su cliente, sus pagos y sus cambios de estado.
   */
  async entregadosEntre(desde: Date, hasta: Date): Promise<Pedido[]> {
    const ids = await this.pedidos
      .createQueryBuilder('pedido')
      .innerJoin('pedido.cambios', 'cambio')
      .innerJoin('cambio.estado', 'estadoCambio')
      .innerJoin('pedido.estado', 'estado')
      .where('estado.nombre = :entregado')
      .andWhere('estadoCambio.nombre = :entregado')
      .andWhere('cambio.fechaHora BETWEEN :desde AND :hasta')
      .setParameters({ entregado: NombreEstadoPedido.Entregado, desde, hasta })
      .select('pedido.id', 'id')
      .getRawMany<{ id: string }>();
    if (ids.length === 0) return [];
    return this.pedidos.find({
      where: { id: In(ids.map((fila) => fila.id)) },
      relations: {
        detalles: { producto: { categoria: true }, modalidad: true },
        cliente: { persona: true },
        pagos: { medioPago: true },
        cambios: { estado: true },
        estimacion: true,
      },
      order: { numeroPedido: 'ASC' },
    });
  }

  /**
   * Para el reporte de rentabilidad: los pedidos que pasaron a Cancelado entre dos instantes, con
   * sus pagos (la seña no se reintegra), su cliente y sus cambios de estado.
   */
  async canceladosEntre(desde: Date, hasta: Date): Promise<Pedido[]> {
    const ids = await this.pedidos
      .createQueryBuilder('pedido')
      .innerJoin('pedido.cambios', 'cambio')
      .innerJoin('cambio.estado', 'estadoCambio')
      .innerJoin('pedido.estado', 'estado')
      .where('estado.nombre = :cancelado')
      .andWhere('estadoCambio.nombre = :cancelado')
      .andWhere('cambio.fechaHora BETWEEN :desde AND :hasta')
      .setParameters({ cancelado: NombreEstadoPedido.Cancelado, desde, hasta })
      .select('pedido.id', 'id')
      .getRawMany<{ id: string }>();
    if (ids.length === 0) return [];
    return this.pedidos.find({
      where: { id: In(ids.map((fila) => fila.id)) },
      relations: {
        cliente: { persona: true },
        pagos: true,
        cambios: { estado: true },
      },
      order: { numeroPedido: 'ASC' },
    });
  }

  /** El pedido con su estado y la fila bloqueada hasta que termine la transacción; null si no existe. */
  bloquearPorId(
    manager: EntityManager,
    pedidoId: string,
  ): Promise<Pedido | null> {
    return manager
      .getRepository(Pedido)
      .createQueryBuilder('pedido')
      .innerJoinAndSelect('pedido.estado', 'estado')
      .setLock('pessimistic_write', undefined, ['pedido'])
      .where('pedido.id = :id', { id: pedidoId })
      .getOne();
  }

  /** Cuántos pedidos del cliente siguen en curso (todavía no se entregaron ni se cancelaron). */
  contarActivosDelCliente(
    manager: EntityManager,
    clienteId: string,
  ): Promise<number> {
    return manager.getRepository(Pedido).count({
      where: {
        cliente: { id: clienteId },
        estado: { nombre: Not(In(ESTADOS_TERMINADOS)) },
      },
    });
  }

  /** Cuántos pedidos del cliente están en alguno de los estados dados. */
  contarDelClienteEnEstados(
    clienteId: string,
    estados: NombreEstadoPedido[],
  ): Promise<number> {
    return this.pedidos.count({
      where: { cliente: { id: clienteId }, estado: { nombre: In(estados) } },
    });
  }

  /** Cuántos pedidos en los estados dados llevan el producto (por ejemplo, en su mesa dulce). */
  contarConProductoEnEstados(
    productoId: string,
    estados: NombreEstadoPedido[],
  ): Promise<number> {
    return this.pedidos.count({
      where: {
        detalles: { producto: { id: productoId } },
        estado: { nombre: In(estados) },
      },
    });
  }

  /** El pedido con su estado, o null si no existe. */
  buscarPorId(pedidoId: string): Promise<Pedido | null> {
    return this.pedidos.findOne({
      where: { id: pedidoId },
      relations: { estado: true },
    });
  }

  /** El pedido de una solicitud, si ya se confirmó. */
  buscarDeSolicitud(solicitudId: string): Promise<Pedido | null> {
    return this.pedidos.findOne({
      where: { solicitud: { id: solicitudId } },
      relations: { estado: true },
    });
  }

  /** El pedido del cliente con su estado y sus pagos, o null si no existe o es de otro cliente. */
  buscarDelCliente(
    pedidoId: string,
    clienteId: string,
  ): Promise<Pedido | null> {
    return this.pedidos.findOne({
      where: { id: pedidoId, cliente: { id: clienteId } },
      relations: {
        estado: true,
        solicitud: true,
        pagos: { medioPago: true },
        pisos: true,
        detalles: { producto: true },
      },
    });
  }

  /** Cuándo se acreditó la última seña del cliente (un pedido señado cuenta como compra), o null. */
  async ultimaSenaDelCliente(
    clienteId: string,
    manager: EntityManager = this.pedidos.manager,
  ): Promise<Date | null> {
    const fila = await manager
      .getRepository(Pedido)
      .createQueryBuilder('pedido')
      .select('MAX(pedido.fechaAcreditacionSena)', 'ultima')
      .where('pedido.clienteId = :clienteId', { clienteId })
      .getRawOne<{ ultima: Date | null }>();
    return fila?.ultima ?? null;
  }

  /**
   * Para la campaña de reactivación: los pedidos de los clientes dados cuya seña se acreditó entre
   * dos instantes (un pedido señado cuenta como compra), por su monto total.
   */
  async comprasDeClientes(
    clienteIds: string[],
    desde: Date,
    hasta: Date,
  ): Promise<CompraDeCliente[]> {
    if (clienteIds.length === 0) return [];
    const pedidos = await this.pedidos.find({
      where: {
        cliente: { id: In(clienteIds) },
        fechaAcreditacionSena: Between(desde, hasta),
      },
      relations: { cliente: true },
      order: { fechaAcreditacionSena: 'ASC' },
    });
    return pedidos.map((p) => ({
      clienteId: p.cliente.id,
      fechaHora: p.fechaAcreditacionSena!,
      monto: p.montoTotal,
      comprobante: `Pedido N° ${p.numeroPedido}`,
    }));
  }

  /** Para la categoría favorita: las unidades de mesa dulce de los pedidos señados, por categoría. */
  async unidadesPorCategoriaDeClientes(
    clienteIds: string[],
  ): Promise<UnidadesPorCategoria[]> {
    if (clienteIds.length === 0) return [];
    const filas = await this.pedidos
      .createQueryBuilder('pedido')
      .innerJoin('pedido.detalles', 'detalle')
      .innerJoin('detalle.producto', 'producto')
      .innerJoin('producto.categoria', 'categoria')
      .select('pedido.clienteId', 'clienteId')
      .addSelect('categoria.id', 'categoriaId')
      .addSelect('categoria.nombre', 'categoria')
      .addSelect('SUM(detalle.cantidad)', 'unidades')
      .where('pedido.clienteId IN (:...clienteIds)', { clienteIds })
      .andWhere('pedido.fechaAcreditacionSena IS NOT NULL')
      .groupBy('pedido.clienteId')
      .addGroupBy('categoria.id')
      .addGroupBy('categoria.nombre')
      .getRawMany<{
        clienteId: string;
        categoriaId: string;
        categoria: string;
        unidades: string;
      }>();
    return filas.map((f) => ({ ...f, unidades: Number(f.unidades) }));
  }

  /** Cuántos pedidos con la seña acreditada hizo cada cliente (cada uno cuenta como una compra). */
  async comprasPorCliente(clienteIds: string[]): Promise<Map<string, number>> {
    if (clienteIds.length === 0) return new Map();
    const filas = await this.pedidos
      .createQueryBuilder('pedido')
      .select('pedido.clienteId', 'clienteId')
      .addSelect('COUNT(*)', 'compras')
      .where('pedido.clienteId IN (:...clienteIds)', { clienteIds })
      .andWhere('pedido.fechaAcreditacionSena IS NOT NULL')
      .groupBy('pedido.clienteId')
      .getRawMany<{ clienteId: string; compras: string }>();
    return new Map(filas.map((f) => [f.clienteId, Number(f.compras)]));
  }

  /** Los pedidos que el cliente ya retiró, con lo que se preparó, sus pagos y cuándo se entregaron. */
  entregadosDelCliente(clienteId: string): Promise<Pedido[]> {
    return this.pedidos.find({
      where: {
        cliente: { id: clienteId },
        estado: { nombre: NombreEstadoPedido.Entregado },
      },
      relations: {
        estado: true,
        pisos: true,
        detalles: { producto: true },
        pagos: { medioPago: true },
        cambios: { estado: true },
      },
    });
  }

  /**
   * Todos los pedidos del cliente, del que se retira antes al que se retira después. No incluye
   * los que está comprando en la tienda (apartados hasta que se acredite la seña).
   */
  async listarDelCliente(clienteId: string): Promise<Pedido[]> {
    const pedidos = await this.pedidos.find({
      where: { cliente: { id: clienteId } },
      relations: {
        estado: true,
        solicitud: true,
        pagos: { medioPago: true },
      },
      order: { fechaEntregaComprometida: 'ASC' },
    });
    return pedidos.filter(
      (pedido) =>
        pedido.estado.nombre !== NombreEstadoPedido.PendienteDeSena ||
        pedido.solicitud !== null,
    );
  }

  /**
   * Toma el pedido del cliente para cobrarle la seña: lo bloquea (dos intentos a la vez no pueden
   * crear dos cobros) y verifica que siga esperando la seña y que el plazo no haya vencido.
   */
  async tomarParaCobrarSena(
    manager: EntityManager,
    pedidoId: string,
    clienteId: string,
    ahora: Date,
  ): Promise<Pedido> {
    const pedido = await manager
      .getRepository(Pedido)
      .createQueryBuilder('pedido')
      .innerJoinAndSelect('pedido.estado', 'estado')
      .innerJoin('pedido.cliente', 'cliente')
      .leftJoinAndSelect('pedido.solicitud', 'solicitud')
      .setLock('pessimistic_write', undefined, ['pedido'])
      .where('pedido.id = :pedidoId AND cliente.id = :clienteId', {
        pedidoId,
        clienteId,
      })
      .getOne();
    if (!pedido) {
      throw new ErrorDeNegocio(
        'No encontramos ese pedido.',
        404,
        'NO_ENCONTRADO',
      );
    }

    const estado = pedido.estado.nombre;
    if (estado === NombreEstadoPedido.Cancelado) {
      throw new ErrorDeNegocio(
        'Este pedido se canceló: ya no se puede pagar la seña.',
        409,
      );
    }
    if (estado !== NombreEstadoPedido.PendienteDeSena) {
      throw new ErrorDeNegocio('La seña de este pedido ya fue pagada.', 409);
    }
    if (pedido.fechaLimiteSena && pedido.fechaLimiteSena <= ahora) {
      throw new ErrorDeNegocio(
        pedido.solicitud === null
          ? 'Pasó el tiempo para pagar la seña y el pedido se descarta. Podés armarlo de nuevo.'
          : 'Se venció el plazo para pagar la seña: el pedido se va a cancelar.',
        409,
      );
    }
    return pedido;
  }

  /**
   * Toma el pedido del cliente para cobrarle el saldo online: lo bloquea (dos intentos a la vez no
   * pueden abrir dos cobros) y verifica que esté listo para retirar y que le quede saldo, que se
   * calcula con lo que ya pagó.
   */
  async tomarParaCobrarSaldo(
    manager: EntityManager,
    pedidoId: string,
    clienteId: string,
  ): Promise<{ pedido: Pedido; saldo: number }> {
    const pedido = await manager
      .getRepository(Pedido)
      .createQueryBuilder('pedido')
      .innerJoinAndSelect('pedido.estado', 'estado')
      .innerJoin('pedido.cliente', 'cliente')
      .setLock('pessimistic_write', undefined, ['pedido'])
      .where('pedido.id = :pedidoId AND cliente.id = :clienteId', {
        pedidoId,
        clienteId,
      })
      .getOne();
    if (!pedido) {
      throw new ErrorDeNegocio(
        'No encontramos ese pedido.',
        404,
        'NO_ENCONTRADO',
      );
    }
    switch (pedido.estado.nombre) {
      case NombreEstadoPedido.ListoParaEntrega:
        break;
      case NombreEstadoPedido.Cancelado:
        throw new ErrorDeNegocio(
          'Este pedido se canceló: no hay saldo para pagar.',
          409,
        );
      case NombreEstadoPedido.Entregado:
        throw new ErrorDeNegocio('Este pedido ya se entregó.', 409);
      default:
        throw new ErrorDeNegocio(
          'El saldo se puede pagar online cuando el pedido esté listo para retirar. Te avisamos por correo.',
          409,
        );
    }
    const saldo = await this.saldoPendiente(manager, pedidoId);
    if (saldo <= 0) {
      throw new ErrorDeNegocio('El saldo de este pedido ya está pagado.', 409);
    }
    return { pedido, saldo };
  }

  /**
   * Acredita la seña: el pedido pasa a "Señado", se anota quién lo cambió (nadie si es automático) y
   * se genera su orden de producción. Con el pedido bloqueado, una acreditación repetida o una
   * seña que llega a un pedido ya cancelado no cambia nada: el resultado lo avisa.
   */
  async acreditarSena(
    manager: EntityManager,
    pedidoId: string,
    ahora: Date,
    /** Quién cobró la seña en el local; nadie si llegó por la billetera virtual. */
    usuarioId: string | null = null,
  ): Promise<ResultadoAcreditacion> {
    const bloqueado = await this.bloquear(manager, pedidoId);
    if (bloqueado.estado.nombre !== NombreEstadoPedido.PendienteDeSena) {
      return {
        acreditada: false,
        pedido: await this.cargarCompleto(manager, pedidoId),
        orden: null,
      };
    }

    const senado = await this.estado(manager, NombreEstadoPedido.Senado);
    await manager.getRepository(Pedido).update(pedidoId, {
      estado: { id: senado.id },
      fechaAcreditacionSena: ahora,
    });
    await this.registrarCambioDeEstado(
      manager,
      pedidoId,
      senado,
      usuarioId,
      ahora,
    );

    const pedido = await this.cargarCompleto(manager, pedidoId);
    const orden = await this.produccion.crearOrden(manager, pedido, ahora);
    return { acreditada: true, pedido, orden };
  }

  /** Los pedidos que siguen esperando la seña pasado su plazo, los más viejos primero y de a tandas. */
  listarConSenaVencida(ahora: Date, maximo: number): Promise<Pedido[]> {
    return this.pedidos.find({
      where: {
        estado: { nombre: NombreEstadoPedido.PendienteDeSena },
        fechaLimiteSena: LessThan(ahora),
      },
      order: { fechaLimiteSena: 'ASC' },
      take: maximo,
    });
  }

  /**
   * Cancela un pedido cuya seña no se pagó a tiempo. Con el pedido bloqueado vuelve a verificar
   * que siga esperando la seña y que el plazo haya vencido (puede haberse pagado en el medio).
   * Devuelve el pedido cancelado, con su cliente, o null si ya no correspondía.
   */
  async cancelarPorSenaImpaga(
    manager: EntityManager,
    pedidoId: string,
    ahora: Date,
  ): Promise<Pedido | null> {
    const bloqueado = await this.bloquear(manager, pedidoId);
    const vencio =
      bloqueado.fechaLimiteSena !== null && bloqueado.fechaLimiteSena < ahora;
    if (
      bloqueado.estado.nombre !== NombreEstadoPedido.PendienteDeSena ||
      !vencio
    ) {
      return null;
    }

    const cancelado = await this.estado(manager, NombreEstadoPedido.Cancelado);
    await manager.getRepository(Pedido).update(pedidoId, {
      estado: { id: cancelado.id },
      motivoCancelacion: MOTIVO_SENA_IMPAGA,
    });
    await this.registrarCambioDeEstado(
      manager,
      pedidoId,
      cancelado,
      null,
      ahora,
    );
    return this.cargarCompleto(manager, pedidoId);
  }

  /**
   * El cliente cancela su pedido. Con el pedido bloqueado verifica que sea suyo y en qué estado
   * está (puede haber cambiado en el medio):
   * - Si todavía espera la seña, se cancela sin cargo: no pagó nada.
   * - Si ya está señado, se cancela solo dentro del plazo desde que se acreditó la seña. La seña
   *   no se reintegra, y la orden de producción, que todavía no empezó, se elimina.
   * - Si ya entró en producción, no se puede cancelar desde acá.
   * Queda anotado quién lo cambió.
   */
  async cancelarPorElCliente(
    manager: EntityManager,
    pedidoId: string,
    clienteId: string,
    usuarioId: string,
    ahora: Date,
    estadoVisto: NombreEstadoPedido,
  ): Promise<Pedido> {
    const pedido = await manager
      .getRepository(Pedido)
      .createQueryBuilder('pedido')
      .innerJoinAndSelect('pedido.estado', 'estado')
      .innerJoin('pedido.cliente', 'cliente')
      .setLock('pessimistic_write', undefined, ['pedido'])
      .where('pedido.id = :pedidoId AND cliente.id = :clienteId', {
        pedidoId,
        clienteId,
      })
      .getOne();
    if (!pedido) {
      throw new ErrorDeNegocio(
        'No encontramos ese pedido.',
        404,
        'NO_ENCONTRADO',
      );
    }
    if (pedido.estado.nombre === NombreEstadoPedido.Cancelado) {
      throw new ErrorDeNegocio('Este pedido ya está cancelado.', 409);
    }
    // Lo que el cliente confirmó es lo que vio: si el pedido cambió (por ejemplo, se acreditó la
    // seña), no se cancela con un aviso que ya no vale.
    if (pedido.estado.nombre !== estadoVisto) {
      throw new ErrorDeNegocio(
        'El estado de tu pedido cambió mientras lo mirabas. Revisalo y, si todavía querés cancelarlo, volvé a intentarlo.',
        409,
      );
    }

    let motivo: string;
    switch (pedido.estado.nombre) {
      case NombreEstadoPedido.PendienteDeSena:
        motivo = MOTIVO_DESISTIMIENTO;
        break;
      case NombreEstadoPedido.Senado: {
        const limite = calcularFechaLimiteCancelacion(
          pedido.plazoCancelacionHoras,
          pedido.fechaAcreditacionSena,
        );
        if (!limite || ahora >= limite) {
          throw new ErrorDeNegocio(
            'Ya pasó el plazo para cancelar este pedido. Si necesitás hacer un cambio, comunicate con el local.',
            409,
          );
        }
        motivo = MOTIVO_CANCELACION_CON_SENA;
        break;
      }
      case NombreEstadoPedido.Entregado:
        throw new ErrorDeNegocio('Este pedido ya fue entregado.', 409);
      default:
        throw new ErrorDeNegocio(
          'Este pedido ya entró en producción, así que no se puede cancelar. Si necesitás hacer un cambio, comunicate con el local.',
          409,
        );
    }

    const cancelado = await this.estado(manager, NombreEstadoPedido.Cancelado);
    await manager.getRepository(Pedido).update(pedidoId, {
      estado: { id: cancelado.id },
      motivoCancelacion: motivo,
    });
    // La seña se queda como lo abonado; lo único que se deshace es la orden que todavía no empezó.
    await this.produccion.eliminarOrden(manager, pedidoId);
    await this.registrarCambioDeEstado(
      manager,
      pedidoId,
      cancelado,
      usuarioId,
      ahora,
    );
    return this.cargarCompleto(manager, pedidoId);
  }

  /**
   * Pasa el pedido a otro estado y deja anotado quién y cuándo. Con `motivoCancelacion` se anota
   * por qué se canceló. Quien llama verifica antes que el cambio esté permitido.
   */
  async cambiarEstado(
    manager: EntityManager,
    pedidoId: string,
    nombre: NombreEstadoPedido,
    usuarioId: string | null,
    ahora: Date,
    datos: { motivoCancelacion?: string } = {},
  ): Promise<void> {
    const estado = await this.estado(manager, nombre);
    await manager
      .getRepository(Pedido)
      .update(pedidoId, { estado: { id: estado.id }, ...datos });
    await this.registrarCambioDeEstado(
      manager,
      pedidoId,
      estado,
      usuarioId,
      ahora,
    );
  }

  /** Guarda los datos del pedido que el personal puede cambiar (nunca lo que hace al precio). */
  async actualizarDatos(
    manager: EntityManager,
    pedidoId: string,
    cambios: Partial<
      Pick<
        Pedido,
        | 'fechaEntregaComprometida'
        | 'tematica'
        | 'dedicatoria'
        | 'notasProduccion'
      >
    >,
  ): Promise<void> {
    await manager.getRepository(Pedido).update(pedidoId, cambios);
  }

  /** Lo que falta pagar del pedido, con los pagos completados hasta ahora. */
  async saldoPendiente(
    manager: EntityManager,
    pedidoId: string,
  ): Promise<number> {
    const pedido = await manager.getRepository(Pedido).findOneOrFail({
      where: { id: pedidoId },
      relations: { pagos: true },
    });
    return calcularSaldoPendiente(pedido.montoTotal, pedido.pagos);
  }

  /** El pedido con su fila bloqueada hasta que termine la transacción (evita dos cambios de estado a la vez). */
  private async bloquear(
    manager: EntityManager,
    pedidoId: string,
  ): Promise<Pedido> {
    const pedido = await manager
      .getRepository(Pedido)
      .createQueryBuilder('pedido')
      .innerJoinAndSelect('pedido.estado', 'estado')
      .setLock('pessimistic_write', undefined, ['pedido'])
      .where('pedido.id = :id', { id: pedidoId })
      .getOne();
    if (!pedido) {
      throw new Error(`El pedido ${pedidoId} no existe.`);
    }
    return pedido;
  }

  /** El pedido con su cliente (y su persona), su estado y su estimación. */
  cargarCompleto(manager: EntityManager, pedidoId: string): Promise<Pedido> {
    return manager.getRepository(Pedido).findOneOrFail({
      where: { id: pedidoId },
      relations: {
        cliente: { persona: true },
        estado: true,
        estimacion: true,
      },
    });
  }

  private estado(
    manager: EntityManager,
    nombre: NombreEstadoPedido,
  ): Promise<EstadoPedido> {
    return manager.getRepository(EstadoPedido).findOneByOrFail({ nombre });
  }

  /** Deja anotado a qué estado pasó el pedido, cuándo y quién (sin usuario si fue el sistema). */
  private async registrarCambioDeEstado(
    manager: EntityManager,
    pedidoId: string,
    estado: EstadoPedido,
    usuarioId: string | null,
    ahora: Date,
  ): Promise<void> {
    const repositorio = manager.getRepository(CambioEstadoPedido);
    await repositorio.save(
      repositorio.create({
        fechaHora: ahora,
        pedido: { id: pedidoId } as Pedido,
        estado,
        usuario: usuarioId ? ({ id: usuarioId } as Usuario) : null,
      }),
    );
    // Los insumos reservados: se liberan si se cancela y se descuentan al entrar en producción.
    if (estado.nombre === NombreEstadoPedido.Cancelado) {
      await this.reservas.liberar(manager, pedidoId);
    } else if (estado.nombre === NombreEstadoPedido.EnProduccion && usuarioId) {
      const { numeroPedido } = await manager
        .getRepository(Pedido)
        .findOneOrFail({
          where: { id: pedidoId },
          select: { numeroPedido: true },
        });
      await this.reservas.consumir(
        manager,
        pedidoId,
        usuarioId,
        `Pedido N° ${numeroPedido}`,
      );
    }
  }
}
