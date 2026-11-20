import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository, type SelectQueryBuilder } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import {
  diaDeLaSemana,
  fechaLocalISO,
  instanteLocal,
  minutosDelDia,
  sumarDias,
} from '../../../common/utils/fechas';
import {
  LIMITE_POR_DEFECTO,
  escaparBusqueda,
  registrosASaltear,
  type Pagina,
} from '../../../common/utils/paginacion';
import { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { ConfiguracionSistema } from '../../reportes-automatizaciones/configuracion/entities/configuracion-sistema.entity';
import type { Persona } from '../../seguridad-acceso/empleados/entities/persona.entity';
import { EstadoOrdenDeProduccion } from '../produccion/entities/orden-de-produccion.entity';
import {
  calcularLineaDeMesaDulce,
  calcularPresupuesto,
  costosDeEstimacion,
  calcularTorta,
  incluyeMesaDulce,
  incluyeTorta,
  porcionesDePeso,
  sumarSubtotales,
} from '../solicitudes-negocio/solicitudes.calculos';
import {
  ETIQUETAS_CUBIERTA,
  ETIQUETAS_FORMA,
  ETIQUETAS_TIPO_PEDIDO,
} from '../solicitudes-negocio/solicitudes.opciones';
import { interpretarCriterio } from './criterio-busqueda';
import {
  MOTIVO_CANCELACION_CON_SENA,
  MOTIVO_DESISTIMIENTO,
} from './pedidos.service';
import {
  camposModificables,
  motivoParaNoCancelar,
  motivoParaNoModificar,
  siguienteEstado,
} from './pedidos.reglas';
import type { AgendaPedidosDto } from './dto/agenda-pedidos.dto';
import type { BuscarPedidosDto } from './dto/buscar-pedidos.dto';
import type { FiltrosDeFechaDto } from './dto/filtros-de-fecha.dto';
import type {
  AgendaDeProduccion,
  CambioDeEstadoVista,
  OrdenDeLaAgenda,
  DetalleDePedidoNegocio,
  PedidoCanceladoPorCliente,
  PedidoDeAgenda,
  PedidoEncontrado,
  ResumenDelInicio,
  SemanaDeProduccion,
} from './dto/respuesta-pedido.dto';
import { NombreEstadoPedido } from './entities/estado-pedido.entity';
import { Pedido } from './entities/pedido.entity';
import { FormaTorta, type PisoTorta } from './entities/piso-torta.entity';
import {
  calcularEstadoDePago,
  calcularFechaLimiteCancelacion,
  calcularMontoAbonado,
  calcularSaldoPendiente,
  describirPreparacion,
} from './pedidos.calculos';
import {
  ESTADOS_DE_LA_AGENDA,
  ETIQUETAS_CANAL,
  ETIQUETAS_ESTADO_DE_PAGO,
  ETIQUETAS_ESTADO_PAGO,
  ETIQUETAS_ESTADO_PEDIDO,
  ETIQUETAS_TIPO_PAGO,
} from './pedidos.opciones';
import { OPCION_OTRA } from '../../reportes-automatizaciones/configuracion/entities/opcion-torta.entity';
import {
  OrdenPorFecha,
  SentidoDeOrden,
} from '../../../common/utils/orden-por-fecha';
import { InsumosDelPedidoService } from './insumos-del-pedido.service';

const ETIQUETAS_ESTADO_ORDEN: Record<EstadoOrdenDeProduccion, string> = {
  [EstadoOrdenDeProduccion.Pendiente]: 'Pendiente',
  [EstadoOrdenDeProduccion.EnProduccion]: 'En producción',
  [EstadoOrdenDeProduccion.Lista]: 'Lista',
};

/** Minutos desde la medianoche → `HH:mm`. */
const aHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;

/** Deja afuera los pedidos que el cliente todavía está pagando en la tienda (apartados). */
const SIN_APARTADOS =
  'NOT (estado.nombre = :apartado AND "pedido"."solicitudId" IS NULL)';

/** El primer y el último instante de la semana que empieza el lunes dado, en hora de Argentina. */
function limitesDeLaSemana(lunes: string): [Date, Date] {
  return [
    instanteLocal(lunes, '00:00'),
    new Date(instanteLocal(sumarDias(lunes, 7), '00:00').getTime() - 1),
  ];
}

/** Cuántos días se muestran en el inicio del panel los pedidos que cancelaron los clientes. */
export const DIAS_AVISO_CANCELACIONES = 7;

const nombreCompleto = (persona: Persona) =>
  `${persona.nombre} ${persona.apellido}`;

/**
 * Lo que consulta el personal del negocio sobre los pedidos: buscarlos, la agenda de los que
 * están en curso y el detalle completo de uno. Solo lectura: nada de esto cambia un pedido.
 */
@Injectable()
export class ConsultaPedidosService {
  constructor(
    @InjectRepository(Pedido) private readonly pedidos: Repository<Pedido>,
    private readonly almacenamiento: AlmacenamientoService,
    private readonly configuracion: ConfiguracionService,
    private readonly insumosDelPedido: InsumosDelPedidoService,
  ) {}

  /**
   * Los pedidos que cancelaron los propios clientes en los últimos días (los más nuevos primero),
   * para avisarle al negocio en el inicio del panel. Se reconocen por el motivo que anota la
   * cancelación del cliente; los que cancela el negocio o el sistema no aparecen.
   */
  async canceladosPorClientes(
    ahora = new Date(),
  ): Promise<PedidoCanceladoPorCliente[]> {
    const desde = new Date(
      ahora.getTime() - DIAS_AVISO_CANCELACIONES * 24 * 60 * 60_000,
    );
    const pedidos = await this.pedidos
      .createQueryBuilder('pedido')
      .innerJoinAndSelect('pedido.estado', 'estado')
      .innerJoinAndSelect('pedido.cliente', 'cliente')
      .innerJoinAndSelect('cliente.persona', 'persona')
      .leftJoinAndSelect('pedido.pagos', 'pago')
      .innerJoinAndSelect('pedido.cambios', 'cambio')
      .innerJoinAndSelect('cambio.estado', 'estadoCambio')
      .where('estado.nombre = :cancelado')
      .andWhere('estadoCambio.nombre = :cancelado')
      .andWhere('pedido.motivoCancelacion IN (:...motivos)')
      .andWhere('cambio.fechaHora >= :desde')
      .setParameters({
        cancelado: NombreEstadoPedido.Cancelado,
        motivos: [MOTIVO_DESISTIMIENTO, MOTIVO_CANCELACION_CON_SENA],
        desde,
      })
      .orderBy('cambio.fechaHora', 'DESC')
      .getMany();

    return pedidos.map((pedido) => {
      const conSena = pedido.motivoCancelacion === MOTIVO_CANCELACION_CON_SENA;
      return {
        id: pedido.id,
        numero: pedido.numeroPedido,
        cliente: nombreCompleto(pedido.cliente.persona),
        telefono: pedido.cliente.persona.telefono,
        tipoPedidoEtiqueta: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
        fechaRetiro: pedido.fechaEntregaComprometida,
        fechaCancelacion: pedido.cambios[0].fechaHora,
        conSena,
        montoRetenido: conSena ? calcularMontoAbonado(pedido.pagos) : 0,
      };
    });
  }

  /**
   * "Buscar Pedido": activos e históricos, por número, nombre o teléfono del cliente, con filtro
   * de estado y de fechas de retiro. Primero el que coincide con el número; después, por fecha de
   * retiro (por defecto) o de compra, lo más reciente primero (por defecto) o lo más antiguo.
   */
  async buscar(filtros: BuscarPedidosDto): Promise<Pagina<PedidoEncontrado>> {
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? LIMITE_POR_DEFECTO;
    const consulta = this.consultaBase();
    this.filtrarPorFechas(consulta, filtros);
    if (filtros.estado) {
      consulta.andWhere('estado.nombre = :estado', { estado: filtros.estado });
    }

    const criterio = filtros.busqueda
      ? interpretarCriterio(filtros.busqueda)
      : null;
    if (criterio?.texto) {
      consulta.andWhere(
        new Brackets((condiciones) => {
          condiciones
            .where('persona.nombre ILIKE :texto')
            .orWhere('persona.apellido ILIKE :texto')
            .orWhere("(persona.nombre || ' ' || persona.apellido) ILIKE :texto")
            .orWhere(
              "(persona.apellido || ' ' || persona.nombre) ILIKE :texto",
            );
          if (criterio.numero !== null) {
            condiciones.orWhere('pedido.numeroPedido = :numero');
          }
          if (criterio.digitos) {
            condiciones.orWhere(
              "regexp_replace(COALESCE(persona.telefono, ''), '[^0-9]', '', 'g') LIKE :digitos",
            );
          }
        }),
        {
          texto: `%${escaparBusqueda(criterio.texto)}%`,
          numero: criterio.numero,
          digitos: `%${criterio.digitos ?? ''}%`,
        },
      );
    }
    const columna =
      filtros.orden === OrdenPorFecha.Compra
        ? 'pedido.fechaPedido'
        : 'pedido.fechaEntregaComprometida';
    const direccion =
      filtros.sentido === SentidoDeOrden.Antiguo ? 'ASC' : 'DESC';
    if (criterio?.numero != null) {
      consulta.orderBy(
        'CASE WHEN pedido.numeroPedido = :numero THEN 0 ELSE 1 END',
        'ASC',
      );
      consulta.addOrderBy(columna, direccion);
    } else {
      consulta.orderBy(columna, direccion);
    }
    consulta.addOrderBy('pedido.numeroPedido', direccion);

    // Las uniones son todas "a uno": no multiplican filas, así que se pagina directo en SQL.
    const [filas, total] = await consulta
      .offset(registrosASaltear(pagina, limite))
      .limit(limite)
      .getManyAndCount();
    return {
      items: filas.map((pedido) => ({
        id: pedido.id,
        numero: pedido.numeroPedido,
        cliente: nombreCompleto(pedido.cliente.persona),
        telefono: pedido.cliente.persona.telefono,
        tipoPedido: pedido.tipoPedido,
        tipoPedidoEtiqueta: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
        canal: pedido.canalOrigen,
        canalEtiqueta: ETIQUETAS_CANAL[pedido.canalOrigen],
        fechaPedido: pedido.fechaPedido,
        fechaRetiro: pedido.fechaEntregaComprometida,
        estado: pedido.estado.nombre,
        estadoEtiqueta: ETIQUETAS_ESTADO_PEDIDO[pedido.estado.nombre],
        montoTotal: pedido.montoTotal,
      })),
      total,
      pagina,
      limite,
    };
  }

  /** "Agenda de Pedidos": los señados, en producción y listos para retirar, del retiro más próximo al más lejano. */
  async agenda(filtros: AgendaPedidosDto): Promise<PedidoDeAgenda[]> {
    const consulta = this.consultaBase()
      .leftJoinAndSelect('pedido.pagos', 'pago')
      .andWhere('estado.nombre IN (:...estados)', {
        estados: filtros.estado ? [filtros.estado] : [...ESTADOS_DE_LA_AGENDA],
      });
    this.filtrarPorFechas(consulta, filtros);
    if (filtros.tipo) {
      consulta.andWhere('pedido.tipoPedido = :tipo', { tipo: filtros.tipo });
    }
    const pedidos = await consulta
      .orderBy('pedido.fechaEntregaComprometida', 'ASC')
      .addOrderBy('pedido.numeroPedido', 'ASC')
      .getMany();

    return pedidos.map((pedido) => {
      const estadoPago = calcularEstadoDePago(pedido.montoTotal, pedido.pagos);
      return {
        id: pedido.id,
        numero: pedido.numeroPedido,
        cliente: nombreCompleto(pedido.cliente.persona),
        telefono: pedido.cliente.persona.telefono,
        tipoPedido: pedido.tipoPedido,
        tipoPedidoEtiqueta: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
        fechaRetiro: pedido.fechaEntregaComprometida,
        estado: pedido.estado.nombre,
        estadoEtiqueta: ETIQUETAS_ESTADO_PEDIDO[pedido.estado.nombre],
        estadoPago,
        estadoPagoEtiqueta: ETIQUETAS_ESTADO_DE_PAGO[estadoPago],
        saldoPendiente: calcularSaldoPendiente(pedido.montoTotal, pedido.pagos),
      };
    });
  }

  /** "Consultar Detalle de Pedido": todo lo del pedido, por bloques. */
  async detalle(id: string): Promise<DetalleDePedidoNegocio> {
    const pedido = await this.pedidos.findOne({
      where: { id },
      relations: {
        cliente: { persona: true },
        estado: true,
        pisos: true,
        detalles: { producto: true },
        estimacion: true,
        ordenDeProduccion: true,
        pagos: { medioPago: true },
        cambios: { estado: true, usuario: { persona: true } },
      },
      order: {
        pisos: { numeroPiso: 'ASC' },
        cambios: { fechaHora: 'ASC' },
        pagos: { fechaHora: 'ASC' },
      },
    });
    if (!pedido) {
      throw new ErrorDeNegocio(
        'No encontramos ese pedido.',
        404,
        'NO_ENCONTRADO',
      );
    }

    const ahora = new Date();
    const persona = pedido.cliente.persona;
    const estadoPago = calcularEstadoDePago(pedido.montoTotal, pedido.pagos);
    const fechaLimiteCancelacion = calcularFechaLimiteCancelacion(
      pedido.plazoCancelacionHoras,
      pedido.fechaAcreditacionSena,
    );
    const orden = pedido.ordenDeProduccion;

    const insumos = await this.insumosDelPedido.estado(pedido);
    return {
      insumos,
      id: pedido.id,
      numero: pedido.numeroPedido,
      estado: pedido.estado.nombre,
      estadoEtiqueta: ETIQUETAS_ESTADO_PEDIDO[pedido.estado.nombre],
      fechaPedido: pedido.fechaPedido,
      cliente: {
        nombre: persona.nombre,
        apellido: persona.apellido,
        telefono: persona.telefono,
        email: persona.email,
      },
      comercial: {
        tipoPedido: pedido.tipoPedido,
        tipoPedidoEtiqueta: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
        canal: pedido.canalOrigen,
        canalEtiqueta: ETIQUETAS_CANAL[pedido.canalOrigen],
        montoTotal: pedido.montoTotal,
        porcentajeSena: pedido.porcentajeSena,
        montoSena: pedido.montoSena,
        montoAbonado: calcularMontoAbonado(pedido.pagos),
        saldoPendiente: calcularSaldoPendiente(pedido.montoTotal, pedido.pagos),
        estadoPago,
        estadoPagoEtiqueta: ETIQUETAS_ESTADO_DE_PAGO[estadoPago],
      },
      torta: this.torta(pedido),
      mesaDulce: this.mesaDulce(pedido),
      diseno: {
        tematica: pedido.tematica,
        dedicatoria: pedido.dedicatoria,
        imagenes: await this.firmarImagenes(pedido.imagenesReferencia),
      },
      acciones: {
        camposModificables: camposModificables(pedido.estado.nombre),
        motivoSinModificar: motivoParaNoModificar(pedido.estado.nombre),
        motivoSinCancelar: motivoParaNoCancelar(
          {
            estado: pedido.estado.nombre,
            plazoCancelacionHoras: pedido.plazoCancelacionHoras,
            fechaAcreditacionSena: pedido.fechaAcreditacionSena,
          },
          ahora,
        ),
        siguienteEstado: siguienteEstado(pedido.estado.nombre),
      },
      control: {
        fechaRetiro: pedido.fechaEntregaComprometida,
        retiro: {
          fecha: fechaLocalISO(pedido.fechaEntregaComprometida),
          hora: aHora(minutosDelDia(pedido.fechaEntregaComprometida)),
        },
        fechaLimiteSena:
          pedido.estado.nombre === NombreEstadoPedido.PendienteDeSena
            ? pedido.fechaLimiteSena
            : null,
        fechaAcreditacionSena: pedido.fechaAcreditacionSena,
        fechaLimiteCancelacion,
        cancelacionVigente:
          pedido.estado.nombre === NombreEstadoPedido.Senado &&
          fechaLimiteCancelacion !== null &&
          ahora < fechaLimiteCancelacion,
        historial: this.historial(pedido),
        pagos: pedido.pagos.map((pago) => ({
          fechaHora: pago.fechaHora,
          tipoEtiqueta: ETIQUETAS_TIPO_PAGO[pago.tipo],
          medioPago: pago.medioPago.nombre,
          monto: pago.monto,
          estado: pago.estado,
          estadoEtiqueta: ETIQUETAS_ESTADO_PAGO[pago.estado],
          comprobante: pago.comprobante ?? pago.idOperacionExterno,
        })),
        notasProduccion: pedido.notasProduccion,
        notaParaCliente: pedido.notaParaCliente,
        motivoCancelacion: pedido.motivoCancelacion,
        ordenDeProduccion: orden
          ? {
              fechaInicioSugerida: orden.fechaInicioSugerida,
              tiempoEstimadoDias: orden.tiempoEstimadoDias + orden.ajusteManual,
              estado: ETIQUETAS_ESTADO_ORDEN[orden.estado],
            }
          : null,
      },
    };
  }

  /**
   * Consultar Agenda de Producción: las órdenes de los pedidos señados, en producción y listos,
   * del día en que conviene empezar al más lejano. Marca las que están en riesgo (tendrían que
   * haber empezado y no empezaron), la carga de cada semana de retiro frente a la capacidad (solo
   * informa) y los períodos no laborables que vienen.
   */
  async agendaProduccion(): Promise<AgendaDeProduccion> {
    const ahora = new Date();
    const hoy = fechaLocalISO(ahora);
    const pedidos = await this.consultaBase()
      .innerJoinAndSelect('pedido.ordenDeProduccion', 'orden')
      .leftJoinAndSelect('pedido.pisos', 'piso')
      .leftJoinAndSelect('pedido.detalles', 'detalle')
      .leftJoinAndSelect('pedido.pagos', 'pago')
      .andWhere('estado.nombre IN (:...estados)', {
        estados: [...ESTADOS_DE_LA_AGENDA],
      })
      .orderBy('orden.fechaInicioSugerida', 'ASC')
      .addOrderBy('pedido.fechaEntregaComprometida', 'ASC')
      .addOrderBy('pedido.numeroPedido', 'ASC')
      .getMany();

    const ordenes: OrdenDeLaAgenda[] = pedidos.map((pedido) => {
      const orden = pedido.ordenDeProduccion as NonNullable<
        Pedido['ordenDeProduccion']
      >;
      const estado = pedido.estado.nombre;
      return {
        ordenId: orden.id,
        pedidoId: pedido.id,
        numero: pedido.numeroPedido,
        cliente: nombreCompleto(pedido.cliente.persona),
        telefono: pedido.cliente.persona.telefono,
        tipoPedidoEtiqueta: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
        descripcion: describirPreparacion(pedido),
        fechaRetiro: pedido.fechaEntregaComprometida,
        fechaInicioSugerida: orden.fechaInicioSugerida,
        tiempoEstimadoDias: orden.tiempoEstimadoDias,
        ajusteManual: orden.ajusteManual,
        diasDeTrabajo: orden.tiempoEstimadoDias + orden.ajusteManual,
        ajustable: orden.estado === EstadoOrdenDeProduccion.Pendiente,
        estado,
        estadoEtiqueta: ETIQUETAS_ESTADO_PEDIDO[estado],
        enRiesgo:
          estado === NombreEstadoPedido.Senado &&
          orden.fechaInicioSugerida <= hoy,
        siguienteEstado: siguienteEstado(estado),
        saldoPendiente: calcularSaldoPendiente(pedido.montoTotal, pedido.pagos),
      };
    });

    const [config, periodos] = await Promise.all([
      this.configuracion.obtener(),
      this.configuracion.periodosNoLaborablesDesde(hoy),
    ]);
    const lunes = [
      ...new Set(
        ordenes.map((o) => {
          const dia = fechaLocalISO(o.fechaRetiro);
          return sumarDias(dia, 1 - diaDeLaSemana(dia));
        }),
      ),
    ].sort();
    const semanas = await Promise.all(
      lunes.map((desde) => this.cargaDeLaSemana(desde, config)),
    );

    return {
      hoy,
      ordenes,
      semanas,
      periodosNoLaborables: periodos.map((p) => ({
        fechaDesde: p.fechaDesde,
        fechaHasta: p.fechaHasta,
        motivo: p.motivo,
      })),
    };
  }

  /**
   * Los números del inicio del panel: los pedidos en curso y cómo viene la producción. Usa las
   * mismas reglas que la Agenda de Producción (en riesgo: debía empezar y todavía no empezó).
   */
  async resumenDelInicio(): Promise<ResumenDelInicio> {
    const hoy = fechaLocalISO(new Date());
    const lunes = sumarDias(hoy, 1 - diaDeLaSemana(hoy));
    const [enCurso, config] = await Promise.all([
      this.pedidos
        .createQueryBuilder('pedido')
        .innerJoinAndSelect('pedido.estado', 'estado')
        .leftJoinAndSelect('pedido.ordenDeProduccion', 'orden')
        .where('estado.nombre IN (:...estados)', {
          estados: [...ESTADOS_DE_LA_AGENDA],
        })
        .getMany(),
      this.configuracion.obtener(),
    ]);
    const en = (estado: NombreEstadoPedido) =>
      enCurso.filter((p) => p.estado.nombre === estado);
    const [desde, hasta] = limitesDeLaSemana(lunes);
    return {
      pedidos: {
        enCurso: enCurso.length,
        listosParaEntregar: en(NombreEstadoPedido.ListoParaEntrega).length,
        seRetiranEstaSemana: enCurso.filter(
          (p) =>
            p.fechaEntregaComprometida >= desde &&
            p.fechaEntregaComprometida <= hasta,
        ).length,
      },
      produccion: {
        porEmpezar: en(NombreEstadoPedido.Senado).length,
        enProduccion: en(NombreEstadoPedido.EnProduccion).length,
        enRiesgo: en(NombreEstadoPedido.Senado).filter(
          (p) =>
            p.ordenDeProduccion !== null &&
            p.ordenDeProduccion.fechaInicioSugerida <= hoy,
        ).length,
        semana: await this.cargaDeLaSemana(lunes, config),
      },
    };
  }

  /**
   * Cuántos pedidos se retiran en la semana que empieza el lunes dado, frente a la capacidad
   * semanal. Cuentan todos menos los cancelados y los que el cliente todavía está pagando.
   */
  private async cargaDeLaSemana(
    desde: string,
    config: ConfiguracionSistema,
  ): Promise<SemanaDeProduccion> {
    const hasta = sumarDias(desde, 6);
    const [inicio, fin] = limitesDeLaSemana(desde);
    const cantidad = await this.pedidos
      .createQueryBuilder('pedido')
      .innerJoin('pedido.estado', 'estado')
      .where(SIN_APARTADOS, { apartado: NombreEstadoPedido.PendienteDeSena })
      .andWhere('estado.nombre <> :cancelado', {
        cancelado: NombreEstadoPedido.Cancelado,
      })
      .andWhere('pedido.fechaEntregaComprometida BETWEEN :inicio AND :fin', {
        inicio,
        fin,
      })
      .getCount();
    const maximo = config.capacidadMaxSemanal;
    return {
      desde,
      hasta,
      pedidos: cantidad,
      capacidadMaxima: maximo,
      alerta:
        maximo > 0 &&
        (cantidad * 100) / maximo >= config.porcentajeAlertaCapacidad,
    };
  }

  /**
   * Pedido con su estado y su cliente: lo que comparten la búsqueda y la agenda. No incluye los
   * que el cliente está comprando en la tienda (apartados hasta que se acredite la seña).
   */
  private consultaBase(): SelectQueryBuilder<Pedido> {
    return this.pedidos
      .createQueryBuilder('pedido')
      .innerJoinAndSelect('pedido.estado', 'estado')
      .innerJoinAndSelect('pedido.cliente', 'cliente')
      .innerJoinAndSelect('cliente.persona', 'persona')
      .where(SIN_APARTADOS, { apartado: NombreEstadoPedido.PendienteDeSena });
  }

  /** Los días de retiro entre "desde" y "hasta", ambos incluidos, en hora de Argentina. */
  private filtrarPorFechas(
    consulta: SelectQueryBuilder<Pedido>,
    filtros: FiltrosDeFechaDto,
  ): void {
    if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta) {
      throw new ErrorDeCampo(
        'hasta',
        'La fecha "hasta" no puede ser anterior a la fecha "desde".',
      );
    }
    if (filtros.desde) {
      consulta.andWhere('pedido.fechaEntregaComprometida >= :desde', {
        desde: instanteLocal(filtros.desde, '00:00'),
      });
    }
    if (filtros.hasta) {
      consulta.andWhere('pedido.fechaEntregaComprometida < :hasta', {
        hasta: instanteLocal(sumarDias(filtros.hasta, 1), '00:00'),
      });
    }
  }

  private torta(pedido: Pedido): DetalleDePedidoNegocio['torta'] {
    if (!incluyeTorta(pedido.tipoPedido)) return null;
    const torta = calcularTorta(
      pedido.pisos.map((p) => p.pesoKg),
      0,
    );
    const estimacion = pedido.estimacion;
    const presupuesto = estimacion
      ? calcularPresupuesto({
          precioBaseTorta: 0,
          costos: costosDeEstimacion(estimacion),
          valorHora: estimacion.valorHoraAplicado,
          subtotalMesaDulce: null,
          porcentajeSena: pedido.porcentajeSena,
        })
      : null;
    return {
      cubierta: pedido.cubierta ? ETIQUETAS_CUBIERTA[pedido.cubierta] : null,
      pisos: pedido.pisos.map((piso) => this.piso(piso)),
      pesoTotalKg: torta.pesoTotalKg,
      porcionesTotales: torta.porcionesTotales,
      estimacion:
        estimacion && presupuesto
          ? {
              precioKiloCubierta: estimacion.precioKiloCubiertaAplicado,
              montoFijoCubierta: estimacion.montoFijoCubiertaAplicado,
              horasManoObraPorKilo: estimacion.horasManoObraPorKiloAplicadas,
              costoDiseno: estimacion.costoDiseno,
              descripcionInsumosEspeciales:
                estimacion.descripcionInsumosEspeciales,
              montoInsumosEspeciales: estimacion.montoInsumosEspeciales,
              horasManoObra: estimacion.horasManoObra,
              valorHoraAplicado: estimacion.valorHoraAplicado,
              manoObra: presupuesto.manoObra,
              subtotal: presupuesto.subtotalEstimacion,
            }
          : null,
    };
  }

  private piso(piso: PisoTorta) {
    return {
      numeroPiso: piso.numeroPiso,
      forma:
        piso.forma === FormaTorta.Otra && piso.formaPersonalizada
          ? piso.formaPersonalizada
          : ETIQUETAS_FORMA[piso.forma],
      pesoKg: piso.pesoKg,
      porciones: porcionesDePeso(piso.pesoKg),
      sabor:
        piso.sabor === OPCION_OTRA && piso.saborPersonalizado
          ? piso.saborPersonalizado
          : piso.sabor,
      relleno:
        piso.relleno === OPCION_OTRA && piso.rellenoPersonalizado
          ? piso.rellenoPersonalizado
          : piso.relleno,
    };
  }

  private mesaDulce(pedido: Pedido): DetalleDePedidoNegocio['mesaDulce'] {
    if (!incluyeMesaDulce(pedido.tipoPedido)) return null;
    const items = pedido.detalles
      .map((detalle) => ({
        nombre: detalle.producto.nombre,
        ...calcularLineaDeMesaDulce(detalle.cantidad, detalle.precioUnitario),
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return { items, subtotal: sumarSubtotales(items) };
  }

  /** La línea de tiempo de estados, con el estado anterior de cada cambio y quién lo hizo. */
  private historial(pedido: Pedido): CambioDeEstadoVista[] {
    return pedido.cambios.map((cambio, indice) => {
      const anterior = indice > 0 ? pedido.cambios[indice - 1].estado : null;
      return {
        estado: cambio.estado.nombre,
        estadoEtiqueta: ETIQUETAS_ESTADO_PEDIDO[cambio.estado.nombre],
        estadoAnteriorEtiqueta: anterior
          ? ETIQUETAS_ESTADO_PEDIDO[anterior.nombre]
          : null,
        fechaHora: cambio.fechaHora,
        usuario: cambio.usuario ? nombreCompleto(cambio.usuario.persona) : null,
      };
    });
  }

  /** Las imágenes con un enlace temporal; una que no se puede firmar se omite en vez de romper el detalle. */
  private async firmarImagenes(
    rutas: string[],
  ): Promise<{ ruta: string; url: string }[]> {
    const firmadas = await Promise.allSettled(
      rutas.map(async (ruta) => ({
        ruta,
        url: await this.almacenamiento.urlFirmada(ruta),
      })),
    );
    return firmadas.flatMap((f) => (f.status === 'fulfilled' ? [f.value] : []));
  }
}
