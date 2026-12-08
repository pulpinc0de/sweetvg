import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Brackets, EntityManager, In, Repository } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import {
  escaparBusqueda,
  registrosASaltear,
} from '../../../common/utils/paginacion';
import type { Cliente } from '../../clientes/entities/cliente.entity';
import type { Empleado } from '../../seguridad-acceso/empleados/entities/empleado.entity';
import type { Usuario } from '../../seguridad-acceso/empleados/entities/usuario.entity';
import type { CarritoOnline } from '../../tienda-online/carrito/entities/carrito-online.entity';
import { EstadoPago } from '../pagos/entities/pago.entity';
import { DetalleVenta } from './entities/detalle-venta.entity';
import { CanalOrigenVenta, EstadoVenta, Venta } from './entities/venta.entity';

/** Lo que hace falta para preparar la venta de una compra online. */
export interface DatosVentaOnline {
  clienteId: string;
  carritoId: string;
  montoTotal: number;
  /** Lo que descuenta el cupón de la campaña; nulo si no se usa. */
  montoDescuentoCupon: number | null;
  fechaHoraRetiro: Date;
  lineas: {
    productoId: string;
    modalidadId: string;
    cantidad: number;
    precioUnitario: number;
  }[];
}

/** Lo que hace falta para registrar una venta del mostrador. */
export interface DatosVentaMostrador {
  clienteId: string | null;
  empleadoId: string;
  montoTotal: number;
  ahora: Date;
  descuento: {
    porcentaje: number;
    operadorId: string;
    motivo: string;
  } | null;
  /** Lo que descuenta el cupón de la campaña; nulo si no se usa. */
  montoDescuentoCupon: number | null;
  lineas: {
    productoId: string;
    modalidadId: string;
    cantidad: number;
    precioUnitario: number;
  }[];
}

export interface CriterioVentasMostrador {
  numero?: number;
  /** Nombre, apellido o teléfono del cliente. */
  cliente?: string;
  /** `AAAA-MM-DD`, hora de Argentina. */
  desde?: string;
  hasta?: string;
  estado?: EstadoVenta;
  /** Sin canal, trae las del mostrador y las compras online ya pagadas. */
  canal?: CanalOrigenVenta;
  pagina: number;
  limite: number;
}

/** Las compras online que el panel ve: las ya pagadas (por retirar o retiradas). */
const ONLINE_PAGADAS = [
  EstadoVenta.PagadoPendienteDeRetiro,
  EstadoVenta.Retirada,
];

/** Una compra de un cliente, para medir la campaña de reactivación. */
export interface CompraDeCliente {
  clienteId: string;
  fechaHora: Date;
  monto: number;
  /** "Venta N° 41" o "Pedido N° 15". */
  comprobante: string;
}

/** Cuántas unidades se compraron de un producto. */
export interface UnidadesPorProducto {
  productoId: string;
  unidades: number;
}

export interface UnidadesPorProductoDeCliente extends UnidadesPorProducto {
  clienteId: string;
  /** El nombre del producto. */
  producto: string;
}

export interface UnidadesPorCategoria {
  clienteId: string;
  categoriaId: string;
  categoria: string;
  unidades: number;
}

/** Las compras que cuentan para la última compra de un cliente. */
const COMPRAS_VALIDAS = `(
  (venta.canalOrigen = '${CanalOrigenVenta.Presencial}' AND venta.estado = '${EstadoVenta.Activa}')
  OR (venta.canalOrigen = '${CanalOrigenVenta.Online}' AND venta.estado IN ('${EstadoVenta.PagadoPendienteDeRetiro}', '${EstadoVenta.Retirada}'))
)`;

const DIA_LOCAL = `(venta.fechaHora AT TIME ZONE 'America/Argentina/Buenos_Aires')::date`;

@Injectable()
export class VentasService {
  constructor(
    @InjectRepository(Venta) private readonly ventas: Repository<Venta>,
  ) {}

  /**
   * Deja lista la venta de una compra online, pendiente de pago. Cada carrito tiene a lo sumo
   * una venta: si el cliente vuelve a intentar pagar, se actualiza la misma en vez de crear otra.
   */
  async prepararVentaOnline(
    manager: EntityManager,
    datos: DatosVentaOnline,
  ): Promise<Venta> {
    const repositorio = manager.getRepository(Venta);
    const existente = await repositorio.findOne({
      where: { carrito: { id: datos.carritoId } },
    });
    if (existente && existente.estado !== EstadoVenta.PendienteDePago) {
      throw new ErrorDeNegocio('Esta compra ya fue pagada.', 409);
    }

    const venta =
      existente ??
      repositorio.create({
        canalOrigen: CanalOrigenVenta.Online,
        cliente: { id: datos.clienteId } as Cliente,
        carrito: { id: datos.carritoId } as CarritoOnline,
        empleado: null,
      });
    venta.estado = EstadoVenta.PendienteDePago;
    venta.fechaHora = new Date();
    venta.montoTotal = datos.montoTotal;
    venta.montoDescuentoCupon = datos.montoDescuentoCupon;
    venta.fechaHoraRetiro = datos.fechaHoraRetiro;
    const guardada = await repositorio.save(venta);

    const detalles = manager.getRepository(DetalleVenta);
    await detalles.delete({ venta: { id: guardada.id } });
    await detalles.insert(
      datos.lineas.map((linea) => ({
        cantidad: linea.cantidad,
        precioUnitario: linea.precioUnitario,
        venta: { id: guardada.id },
        producto: { id: linea.productoId },
        modalidad: { id: linea.modalidadId },
      })),
    );
    return guardada;
  }

  /** El id de la venta online de un carrito (la compra que el cliente está pagando), si existe. */
  async idDeVentaDelCarrito(carritoId: string): Promise<string | null> {
    const venta = await this.ventas.findOne({
      where: { carrito: { id: carritoId } },
      select: { id: true },
    });
    return venta?.id ?? null;
  }

  /** Una venta del cliente, con sus productos y su pago. Las de otros clientes no se encuentran. */
  buscarDelCliente(ventaId: string, clienteId: string): Promise<Venta | null> {
    return this.ventas.findOne({
      where: { id: ventaId, cliente: { id: clienteId } },
      relations: {
        detalles: { producto: true, modalidad: true },
        pago: { medioPago: true },
      },
      order: { detalles: { producto: { nombre: 'ASC' } } },
    });
  }

  /**
   * La venta lista para confirmar su pago: con sus productos (y los componentes de cajas y
   * packs, para descontar el stock), su carrito y su cliente.
   */
  cargarParaConfirmar(manager: EntityManager, ventaId: string): Promise<Venta> {
    return manager.getRepository(Venta).findOneOrFail({
      where: { id: ventaId },
      relations: {
        detalles: {
          producto: { componentes: { componente: true } },
          modalidad: true,
        },
        carrito: true,
        cliente: { persona: true },
      },
    });
  }

  /** Las compras online pagadas que el cliente todavía no retiró, de la que se retira antes a la que se retira después. */
  pendientesDeRetiroDelCliente(clienteId: string): Promise<Venta[]> {
    return this.ventas.find({
      where: {
        cliente: { id: clienteId },
        canalOrigen: CanalOrigenVenta.Online,
        estado: EstadoVenta.PagadoPendienteDeRetiro,
      },
      order: { fechaHoraRetiro: 'ASC' },
    });
  }

  /** Las compras online pagadas y sin retirar cuyo retiro cae entre dos instantes. */
  pendientesDeRetiroEntre(desde: Date, hasta: Date): Promise<Venta[]> {
    return this.ventas.find({
      where: {
        canalOrigen: CanalOrigenVenta.Online,
        estado: EstadoVenta.PagadoPendienteDeRetiro,
        fechaHoraRetiro: Between(desde, hasta),
      },
      relations: { cliente: { persona: true } },
    });
  }

  /** Las compras online ya retiradas de un cliente, de la más reciente a la más antigua. */
  historialDelCliente(clienteId: string): Promise<Venta[]> {
    return this.ventas.find({
      where: {
        cliente: { id: clienteId },
        canalOrigen: CanalOrigenVenta.Online,
        estado: EstadoVenta.Retirada,
      },
      relations: { detalles: { producto: true, modalidad: true } },
      order: { fechaHora: 'DESC', detalles: { producto: { nombre: 'ASC' } } },
    });
  }

  /**
   * Todas las compras de un cliente que el negocio ve en su historial: las online ya pagadas
   * (retiradas o por retirar) y las del mostrador (incluidas las anuladas), de la más reciente a
   * la más antigua. Las compras online que nunca se pagaron no cuentan.
   */
  historialCompletoDelCliente(clienteId: string): Promise<Venta[]> {
    return this.ventas.find({
      where: [
        {
          cliente: { id: clienteId },
          canalOrigen: CanalOrigenVenta.Online,
          estado: In([
            EstadoVenta.PagadoPendienteDeRetiro,
            EstadoVenta.Retirada,
          ]),
        },
        {
          cliente: { id: clienteId },
          canalOrigen: CanalOrigenVenta.Presencial,
        },
      ],
      relations: { detalles: { producto: true, modalidad: true } },
      order: { fechaHora: 'DESC', detalles: { producto: { nombre: 'ASC' } } },
    });
  }

  /** El cliente retiró su compra en el local. Solo se puede retirar una compra ya pagada. */
  async marcarRetirada(ventaId: string): Promise<Venta> {
    const venta = await this.ventas.findOneBy({ id: ventaId });
    if (!venta) {
      throw new ErrorDeNegocio(
        'No encontramos esa compra.',
        404,
        'NO_ENCONTRADO',
      );
    }
    if (venta.estado === EstadoVenta.Retirada) {
      throw new ErrorDeNegocio('Esta compra ya figura como retirada.', 409);
    }
    if (venta.estado !== EstadoVenta.PagadoPendienteDeRetiro) {
      throw new ErrorDeNegocio(
        'Solo se puede marcar como retirada una compra online ya pagada.',
        409,
      );
    }
    venta.estado = EstadoVenta.Retirada;
    venta.fechaHoraRetiroEfectivo = new Date();
    return this.ventas.save(venta);
  }

  /** Registra una venta del mostrador con sus líneas, dentro de la transacción en curso. */
  async registrarMostrador(
    manager: EntityManager,
    datos: DatosVentaMostrador,
  ): Promise<Venta> {
    const repositorio = manager.getRepository(Venta);
    const venta = await repositorio.save(
      repositorio.create({
        canalOrigen: CanalOrigenVenta.Presencial,
        estado: EstadoVenta.Activa,
        fechaHora: datos.ahora,
        montoTotal: datos.montoTotal,
        fechaHoraRetiro: null,
        porcentajeDescuento: datos.descuento?.porcentaje ?? null,
        operadorDescuento: datos.descuento
          ? ({ id: datos.descuento.operadorId } as Usuario)
          : null,
        motivoDescuento: datos.descuento?.motivo ?? null,
        montoDescuentoCupon: datos.montoDescuentoCupon,
        cliente: datos.clienteId ? ({ id: datos.clienteId } as Cliente) : null,
        empleado: { id: datos.empleadoId } as Empleado,
        carrito: null,
      }),
    );
    await manager.getRepository(DetalleVenta).insert(
      datos.lineas.map((linea) => ({
        cantidad: linea.cantidad,
        precioUnitario: linea.precioUnitario,
        venta: { id: venta.id },
        producto: { id: linea.productoId },
        modalidad: { id: linea.modalidadId },
      })),
    );
    return venta;
  }

  /**
   * Busca ventas por número, cliente, fechas, estado y canal, de la más reciente a la más antigua:
   * las del mostrador y las compras online ya pagadas (las que nunca se pagaron no se muestran).
   */
  async buscarMostrador(
    criterio: CriterioVentasMostrador,
  ): Promise<{ filas: Venta[]; total: number }> {
    const consulta = this.ventas
      .createQueryBuilder('venta')
      .leftJoinAndSelect('venta.cliente', 'cliente')
      .leftJoinAndSelect('cliente.persona', 'persona')
      .leftJoinAndSelect('venta.pago', 'pago')
      .leftJoinAndSelect('pago.medioPago', 'medio')
      .where(
        new Brackets((canales) => {
          if (criterio.canal !== CanalOrigenVenta.Online) {
            canales.orWhere('venta.canalOrigen = :presencial');
          }
          if (criterio.canal !== CanalOrigenVenta.Presencial) {
            canales.orWhere(
              'venta.canalOrigen = :online AND venta.estado IN (:...pagadas)',
            );
          }
        }),
        {
          presencial: CanalOrigenVenta.Presencial,
          online: CanalOrigenVenta.Online,
          pagadas: ONLINE_PAGADAS,
        },
      );
    if (criterio.numero !== undefined) {
      consulta.andWhere('venta.numeroVenta = :numero', {
        numero: criterio.numero,
      });
    }
    if (criterio.estado) {
      consulta.andWhere('venta.estado = :estado', { estado: criterio.estado });
    }
    if (criterio.desde) {
      consulta.andWhere(`${DIA_LOCAL} >= :desde`, { desde: criterio.desde });
    }
    if (criterio.hasta) {
      consulta.andWhere(`${DIA_LOCAL} <= :hasta`, { hasta: criterio.hasta });
    }
    if (criterio.cliente) {
      consulta.andWhere(
        new Brackets((condiciones) =>
          condiciones
            .where('persona.nombre ILIKE :texto')
            .orWhere('persona.apellido ILIKE :texto')
            .orWhere("(persona.nombre || ' ' || persona.apellido) ILIKE :texto")
            .orWhere('persona.telefono ILIKE :texto'),
        ),
        { texto: `%${escaparBusqueda(criterio.cliente)}%` },
      );
    }
    const [filas, total] = await consulta
      .orderBy('venta.fechaHora', 'DESC')
      .skip(registrosASaltear(criterio.pagina, criterio.limite))
      .take(criterio.limite)
      .getManyAndCount();
    return { filas, total };
  }

  /**
   * Una venta del mostrador o una compra online ya pagada, con todo lo que muestra su
   * comprobante, o null si no existe.
   */
  detalleMostrador(
    id: string,
    manager: EntityManager = this.ventas.manager,
  ): Promise<Venta | null> {
    return manager.getRepository(Venta).findOne({
      where: [
        { id, canalOrigen: CanalOrigenVenta.Presencial },
        {
          id,
          canalOrigen: CanalOrigenVenta.Online,
          estado: In(ONLINE_PAGADAS),
        },
      ],
      relations: {
        detalles: { producto: true, modalidad: true },
        cliente: { persona: true },
        empleado: { persona: true },
        operadorDescuento: { persona: true },
        pago: { medioPago: true, cierreCaja: true },
      },
      order: { detalles: { producto: { nombre: 'ASC' } } },
    });
  }

  /**
   * La venta del mostrador bloqueada hasta que termine la transacción (dos anulaciones a la vez
   * no se pisan), con sus productos y los componentes de cajas y packs para reponer el stock.
   */
  async bloquearMostrador(
    manager: EntityManager,
    id: string,
  ): Promise<Venta | null> {
    const bloqueada = await manager
      .getRepository(Venta)
      .createQueryBuilder('venta')
      .setLock('pessimistic_write')
      .where('venta.id = :id', { id })
      .andWhere('venta.canalOrigen = :canal', {
        canal: CanalOrigenVenta.Presencial,
      })
      .getOne();
    if (!bloqueada) return null;
    return manager.getRepository(Venta).findOneOrFail({
      where: { id },
      relations: {
        detalles: {
          producto: { componentes: { componente: true } },
          modalidad: true,
        },
        cliente: true,
      },
    });
  }

  async marcarAnulada(manager: EntityManager, id: string): Promise<void> {
    await manager
      .getRepository(Venta)
      .update(id, { estado: EstadoVenta.Anulada });
  }

  /**
   * Cuándo hizo el cliente su última compra válida: una venta del mostrador no anulada o una
   * compra online pagada. Null si no tiene ninguna.
   */
  async ultimaCompraDelCliente(
    clienteId: string,
    manager: EntityManager = this.ventas.manager,
  ): Promise<Date | null> {
    const fila = await manager
      .getRepository(Venta)
      .createQueryBuilder('venta')
      .select('MAX(venta.fechaHora)', 'ultima')
      .where('venta.clienteId = :clienteId', { clienteId })
      .andWhere(COMPRAS_VALIDAS)
      .getRawOne<{ ultima: Date | null }>();
    return fila?.ultima ?? null;
  }

  /**
   * Para la campaña de reactivación: las compras válidas (mostrador no anuladas y online pagadas)
   * de los clientes dados entre dos instantes, por la fecha de la venta.
   */
  async comprasDeClientes(
    clienteIds: string[],
    desde: Date,
    hasta: Date,
  ): Promise<CompraDeCliente[]> {
    if (clienteIds.length === 0) return [];
    const filas = await this.ventas
      .createQueryBuilder('venta')
      .select('venta.clienteId', 'clienteId')
      .addSelect('venta.fechaHora', 'fechaHora')
      .addSelect('venta.montoTotal', 'monto')
      .addSelect('venta.numeroVenta', 'numero')
      .where('venta.clienteId IN (:...clienteIds)', { clienteIds })
      .andWhere(COMPRAS_VALIDAS)
      .andWhere('venta.fechaHora BETWEEN :desde AND :hasta', { desde, hasta })
      .orderBy('venta.fechaHora', 'ASC')
      .getRawMany<{
        clienteId: string;
        fechaHora: Date;
        monto: string;
        numero: number;
      }>();
    return filas.map((f) => ({
      clienteId: f.clienteId,
      fechaHora: new Date(f.fechaHora),
      monto: Number(f.monto),
      comprobante: `Venta N° ${f.numero}`,
    }));
  }

  /**
   * Los productos más comprados desde una fecha, del que más unidades se llevó al que menos
   * (mostrador y compras online pagadas, sin ventas anuladas). Ante igual cantidad, el más
   * reciente en venderse va primero.
   */
  async productosMasVendidos(desde: Date): Promise<UnidadesPorProducto[]> {
    const filas = await this.ventas
      .createQueryBuilder('venta')
      .innerJoin('venta.detalles', 'detalle')
      .select('detalle.productoId', 'productoId')
      .addSelect('SUM(detalle.cantidad)', 'unidades')
      .addSelect('MAX(venta.fechaHora)', 'ultimaVenta')
      .where('venta.fechaHora >= :desde', { desde })
      .andWhere(COMPRAS_VALIDAS)
      .groupBy('detalle.productoId')
      .orderBy('SUM(detalle.cantidad)', 'DESC')
      .addOrderBy('MAX(venta.fechaHora)', 'DESC')
      .getRawMany<{ productoId: string; unidades: string }>();
    return filas.map((f) => ({
      productoId: f.productoId,
      unidades: Number(f.unidades),
    }));
  }

  /**
   * Para los productos favoritos: cuántas unidades compró cada cliente de cada producto que hoy
   * se vende en la vidriera, de más a menos (mostrador y compras online pagadas, sin ventas
   * anuladas).
   */
  async unidadesPorProductoDeClientes(
    clienteIds: string[],
  ): Promise<UnidadesPorProductoDeCliente[]> {
    if (clienteIds.length === 0) return [];
    const filas = await this.ventas
      .createQueryBuilder('venta')
      .innerJoin('venta.detalles', 'detalle')
      .innerJoin('detalle.producto', 'producto')
      .select('venta.clienteId', 'clienteId')
      .addSelect('detalle.productoId', 'productoId')
      .addSelect('producto.nombre', 'producto')
      .addSelect('SUM(detalle.cantidad)', 'unidades')
      .where('venta.clienteId IN (:...clienteIds)', { clienteIds })
      .andWhere(COMPRAS_VALIDAS)
      .andWhere('producto.activo = true')
      .andWhere('producto.vendeEnVidriera = true')
      .groupBy('venta.clienteId')
      .addGroupBy('detalle.productoId')
      .addGroupBy('producto.nombre')
      .orderBy('SUM(detalle.cantidad)', 'DESC')
      .addOrderBy('MAX(venta.fechaHora)', 'DESC')
      .getRawMany<{
        clienteId: string;
        productoId: string;
        producto: string;
        unidades: string;
      }>();
    return filas.map((f) => ({ ...f, unidades: Number(f.unidades) }));
  }

  /** Para la categoría favorita: cuántas unidades compró cada cliente de cada categoría. */
  async unidadesPorCategoriaDeClientes(
    clienteIds: string[],
  ): Promise<UnidadesPorCategoria[]> {
    if (clienteIds.length === 0) return [];
    const filas = await this.ventas
      .createQueryBuilder('venta')
      .innerJoin('venta.detalles', 'detalle')
      .innerJoin('detalle.producto', 'producto')
      .innerJoin('producto.categoria', 'categoria')
      .select('venta.clienteId', 'clienteId')
      .addSelect('categoria.id', 'categoriaId')
      .addSelect('categoria.nombre', 'categoria')
      .addSelect('SUM(detalle.cantidad)', 'unidades')
      .where('venta.clienteId IN (:...clienteIds)', { clienteIds })
      .andWhere(COMPRAS_VALIDAS)
      .groupBy('venta.clienteId')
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

  /**
   * Si una venta todavía retiene el cupón de la campaña que se usó en ella: sí, si es una compra
   * válida o una compra online que espera la confirmación del pago. Una venta anulada, o una compra
   * online cuyo pago se rechazó o se abandonó, lo deja libre. Nula si la venta no existe.
   */
  async situacionParaCupon(
    ventaId: string,
    manager: EntityManager = this.ventas.manager,
  ): Promise<{
    numeroVenta: number;
    retieneCupon: boolean;
    esperandoPago: boolean;
  } | null> {
    const venta = await manager.getRepository(Venta).findOne({
      where: { id: ventaId },
      relations: { pago: true },
    });
    if (!venta) return null;
    const presencial = venta.canalOrigen === CanalOrigenVenta.Presencial;
    const valida = presencial
      ? venta.estado === EstadoVenta.Activa
      : venta.estado === EstadoVenta.PagadoPendienteDeRetiro ||
        venta.estado === EstadoVenta.Retirada;
    const esperandoPago =
      !presencial &&
      venta.estado === EstadoVenta.PendienteDePago &&
      venta.pago?.estado === EstadoPago.PendienteConfirmacion;
    return {
      numeroVenta: venta.numeroVenta,
      retieneCupon: valida || esperandoPago,
      esperandoPago,
    };
  }

  /**
   * Para el reporte de la campaña: de las ventas dadas, las que son compras válidas (no anuladas
   * ni pendientes de pago), con sus renglones, para saber cuánto se vendió con cada cupón y a qué
   * costo.
   */
  comprasValidasConDetalles(ids: string[]): Promise<Venta[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.ventas
      .createQueryBuilder('venta')
      .leftJoinAndSelect('venta.detalles', 'detalle')
      .leftJoinAndSelect('detalle.modalidad', 'modalidad')
      .where('venta.id IN (:...ids)', { ids })
      .andWhere(COMPRAS_VALIDAS)
      .getMany();
  }

  /** Cuántas compras válidas (ventas del mostrador y compras online pagadas) hizo cada cliente. */
  async comprasPorCliente(clienteIds: string[]): Promise<Map<string, number>> {
    if (clienteIds.length === 0) return new Map();
    const filas = await this.ventas
      .createQueryBuilder('venta')
      .select('venta.clienteId', 'clienteId')
      .addSelect('COUNT(*)', 'compras')
      .where('venta.clienteId IN (:...clienteIds)', { clienteIds })
      .andWhere(COMPRAS_VALIDAS)
      .groupBy('venta.clienteId')
      .getRawMany<{ clienteId: string; compras: string }>();
    return new Map(filas.map((f) => [f.clienteId, Number(f.compras)]));
  }

  /** Las ventas dadas con sus líneas, para calcular cuánto se descontó en cada una. */
  conDetalles(
    ids: string[],
    manager: EntityManager = this.ventas.manager,
  ): Promise<Venta[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return manager.getRepository(Venta).find({
      where: { id: In(ids) },
      relations: { detalles: true },
    });
  }

  /**
   * Para el reporte de ventas: las ventas de mostrador no anuladas hechas entre dos instantes, y
   * las compras online pagadas cuyo pago se acreditó entre esos instantes. Con sus renglones
   * (producto, categoría y presentación), su cliente y su pago.
   */
  paraReporte(desde: Date, hasta: Date): Promise<Venta[]> {
    return this.ventas
      .createQueryBuilder('venta')
      .leftJoinAndSelect('venta.detalles', 'detalle')
      .leftJoinAndSelect('detalle.producto', 'producto')
      .leftJoinAndSelect('producto.categoria', 'categoria')
      .leftJoinAndSelect('detalle.modalidad', 'modalidad')
      .leftJoinAndSelect('venta.cliente', 'cliente')
      .leftJoinAndSelect('cliente.persona', 'persona')
      .leftJoinAndSelect('venta.pago', 'pago')
      .leftJoinAndSelect('pago.medioPago', 'medioPago')
      .where(
        new Brackets((mostrador) =>
          mostrador
            .where('venta.canalOrigen = :presencial', {
              presencial: CanalOrigenVenta.Presencial,
            })
            .andWhere('venta.estado <> :anulada', {
              anulada: EstadoVenta.Anulada,
            })
            .andWhere('venta.fechaHora BETWEEN :desde AND :hasta'),
        ),
      )
      .orWhere(
        new Brackets((online) =>
          online
            .where('venta.canalOrigen = :online', {
              online: CanalOrigenVenta.Online,
            })
            .andWhere('venta.estado IN (:...pagadas)', {
              pagadas: [
                EstadoVenta.PagadoPendienteDeRetiro,
                EstadoVenta.Retirada,
              ],
            })
            .andWhere('pago.fechaHora BETWEEN :desde AND :hasta'),
        ),
      )
      .setParameters({ desde, hasta })
      .orderBy('venta.numeroVenta', 'ASC')
      .getMany();
  }

  async marcarPagada(manager: EntityManager, venta: Venta): Promise<void> {
    await manager
      .getRepository(Venta)
      .update(venta.id, { estado: EstadoVenta.PagadoPendienteDeRetiro });
  }
}
