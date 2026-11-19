import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import {
  diaDeLaSemana,
  fechaLocalISO,
  sumarDias,
} from '../../../common/utils/fechas';
import { ClientesService } from '../../clientes/clientes.service';
import { EstadoCliente } from '../../clientes/entities/cliente.entity';
import {
  MEDIOS_PRESENCIALES,
  calcularVuelto,
} from '../../punto-venta/pagos/cobros.calculos';
import { NombreMedioPago } from '../../punto-venta/pagos/entities/medio-pago.entity';
import { TipoPago } from '../../punto-venta/pagos/entities/pago.entity';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { ConfiguracionSistema } from '../../reportes-automatizaciones/configuracion/entities/configuracion-sistema.entity';
import type { HorariosDeSolicitud } from '../../tienda-online/solicitudes/dto/respuesta-solicitud.dto';
import {
  SolicitudesService,
  type LineaResuelta,
} from '../../tienda-online/solicitudes/solicitudes.service';
import { FormaTorta } from '../pedidos/entities/piso-torta.entity';
import { plazoCancelacionHorasDe } from '../pedidos/pedidos.calculos';
import { PedidosService } from '../pedidos/pedidos.service';
import type { TipoPedido } from '../solicitudes-negocio/entities/solicitud-pedido-online.entity';
import {
  calcularPresupuesto,
  incluyeTorta,
  leerCostosDeTorta,
  type CostosDeTorta,
  validarArmadoDeTorta,
} from '../solicitudes-negocio/solicitudes.calculos';
import { SolicitudesNegocioService } from '../solicitudes-negocio/solicitudes-negocio.service';
import type { PresupuestoPresencialDto } from './dto/presupuesto-presencial.dto';
import type { RegistrarPedidoPresencialDto } from './dto/registrar-pedido-presencial.dto';
import type {
  CapacidadDeLaSemana,
  OpcionesPedidoPresencial,
  PedidoPresencialRegistrado,
  PresupuestoPresencial,
} from './dto/respuesta-pedido-presencial.dto';
import { OPCION_OTRA } from '../../reportes-automatizaciones/configuracion/entities/opcion-torta.entity';
import { OpcionesTortaService } from '../../reportes-automatizaciones/configuracion/opciones-torta.service';
import type {
  RevisarArmadoDto,
  RevisionDeArmado,
} from '../solicitudes-negocio/dto/revisar-armado.dto';

const ETIQUETAS_MEDIO: Record<(typeof MEDIOS_PRESENCIALES)[number], string> = {
  [NombreMedioPago.Efectivo]: 'Efectivo',
  [NombreMedioPago.Transferencia]: 'Transferencia',
  [NombreMedioPago.QR]: 'QR',
};

const aTexto = (texto?: string) => (texto ? texto : null);

/** `AAAA-MM-DD` → `DD/MM`. */
const diaYMes = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;

interface Calculo {
  presupuesto: PresupuestoPresencial;
  costos: CostosDeTorta | null;
  lineas: LineaResuelta[];
}

/**
 * Registrar Pedido Personalizado Presencial. El empleado arma el pedido junto al cliente con las
 * mismas reglas que la solicitud online, estima el costo de la torta como al confirmar una
 * solicitud, y el pedido se guarda solo si la seña se cobra en el mismo acto: nace "Señado".
 */
@Injectable()
export class PedidosPresencialesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly solicitudes: SolicitudesService,
    private readonly negocio: SolicitudesNegocioService,
    private readonly pedidos: PedidosService,
    private readonly pagos: PagosService,
    private readonly clientes: ClientesService,
    private readonly configuracion: ConfiguracionService,
    private readonly opcionesTorta: OpcionesTortaService,
  ) {}

  async opciones(): Promise<OpcionesPedidoPresencial> {
    const [opciones, config] = await Promise.all([
      this.solicitudes.opciones(),
      this.configuracion.obtener(),
    ]);
    return {
      ...opciones,
      valorHora: config.costoManoObraHora,
      mediosDePago: MEDIOS_PRESENCIALES.map((valor) => ({
        valor,
        etiqueta: ETIQUETAS_MEDIO[valor],
      })),
    };
  }

  horariosDeRetiro(tipo: TipoPedido): Promise<HorariosDeSolicitud> {
    return this.solicitudes.horariosDeRetiro(tipo);
  }

  /** La carga de la semana (lunes a domingo) en que cae el retiro. Solo informa: no bloquea. */
  async capacidad(fecha: string): Promise<CapacidadDeLaSemana> {
    const desde = sumarDias(fecha, 1 - diaDeLaSemana(fecha));
    const hasta = sumarDias(desde, 6);
    const [config, pedidos] = await Promise.all([
      this.configuracion.obtener(),
      this.pedidos.contarConRetiroEntre(desde, hasta),
    ]);
    const maximo = config.capacidadMaxSemanal;
    const conEste = pedidos + 1;
    const alerta =
      maximo > 0 &&
      (conEste * 100) / maximo >= config.porcentajeAlertaCapacidad;
    return {
      desde,
      hasta,
      pedidos,
      capacidadMaxima: maximo,
      alerta,
      mensaje: alerta
        ? `La semana del ${diaYMes(desde)} al ${diaYMes(hasta)} ya tiene ${pedidos} ${pedidos === 1 ? 'pedido' : 'pedidos'}: con este serían ${conEste}, y la capacidad semanal es de ${maximo}. Podés tomarlo igual.`
        : null,
    };
  }

  /** El precio completo, sin guardar nada: es lo que el empleado le informa al cliente. */
  revisarArmado(datos: RevisarArmadoDto): RevisionDeArmado {
    return this.solicitudes.revisarArmado(datos);
  }

  async presupuesto(
    datos: PresupuestoPresencialDto,
  ): Promise<PresupuestoPresencial> {
    const config = await this.configuracion.obtener();
    return (await this.calcular(datos, config)).presupuesto;
  }

  async registrar(
    usuarioId: string,
    datos: RegistrarPedidoPresencialDto,
  ): Promise<PedidoPresencialRegistrado> {
    await this.verificarCliente(datos.clienteId);
    if (datos.pisos?.length) {
      validarArmadoDeTorta(datos.pisos);
      datos.pisos = await this.opcionesTorta.normalizarPisos(datos.pisos);
    }
    const config = await this.configuracion.obtener();
    const fechaRetiro = await this.solicitudes.validarRetiro(datos, config);
    const { presupuesto, costos, lineas } = await this.calcular(datos, config);
    if (datos.montoSenaInformado !== presupuesto.sena) {
      throw new ErrorDeNegocio(
        'El precio cambió mientras cargabas el pedido. Revisá el resumen y volvé a confirmar.',
        409,
      );
    }
    const { medioPago, montoRecibido, comprobante } = datos.cobro;
    const vuelto = calcularVuelto(
      presupuesto.sena,
      medioPago,
      montoRecibido,
      'cobro.montoRecibido',
    );
    const ahora = new Date();
    const conTorta = incluyeTorta(datos.tipoPedido);

    return this.dataSource.transaction(async (manager) => {
      // De a un pedido por cliente a la vez: así el límite no se pasa con dos cargas simultáneas.
      await this.negocio.bloquearAlCliente(manager, datos.clienteId);
      const activos = await this.negocio.contarActivasDelCliente(
        manager,
        datos.clienteId,
      );
      if (activos >= config.limitePedidosPorCliente) {
        throw new ErrorDeNegocio(
          `El cliente ya tiene ${activos} ${activos === 1 ? 'pedido personalizado' : 'pedidos personalizados'} en curso (contando sus solicitudes online) y el límite es de ${config.limitePedidosPorCliente}. El Administrador puede cambiar el límite en "Parámetros".`,
          409,
        );
      }

      const { pedido } = await this.pedidos.crearPresencial(manager, {
        clienteId: datos.clienteId,
        tipoPedido: datos.tipoPedido,
        cubierta: conTorta ? (datos.cubierta ?? null) : null,
        tematica: aTexto(datos.tematica),
        dedicatoria: conTorta ? aTexto(datos.dedicatoria) : null,
        fechaEntregaComprometida: fechaRetiro,
        montoTotal: presupuesto.total,
        montoSena: presupuesto.sena,
        porcentajeSena: config.porcentajeSenaDefecto,
        plazoCancelacionHoras: plazoCancelacionHorasDe(
          datos.tipoPedido,
          config,
        ),
        estimacion: costos
          ? {
              ...costos,
              descripcionInsumosEspeciales: aTexto(
                datos.descripcionInsumosEspeciales,
              ),
              valorHoraAplicado: config.costoManoObraHora,
            }
          : null,
        pisos: (conTorta ? (datos.pisos ?? []) : []).map((piso) => ({
          forma: piso.forma,
          formaPersonalizada:
            piso.forma === FormaTorta.Otra
              ? aTexto(piso.formaPersonalizada)
              : null,
          pesoKg: piso.pesoKg,
          sabor: piso.sabor,
          saborPersonalizado:
            piso.sabor === OPCION_OTRA ? aTexto(piso.saborPersonalizado) : null,
          relleno: piso.relleno,
          rellenoPersonalizado:
            piso.relleno === OPCION_OTRA
              ? aTexto(piso.rellenoPersonalizado)
              : null,
        })),
        lineas: lineas.map((linea) => ({
          productoId: linea.productoId,
          modalidadId: linea.modalidadId,
          cantidad: linea.cantidad,
          precioUnitario: linea.precioUnitario,
        })),
        usuarioId,
        ahora,
      });

      // Un pedido señado cuenta como compra: el cliente deja de figurar como inactivo.
      await this.clientes.registrarUltimaCompra(
        datos.clienteId,
        fechaLocalISO(ahora),
        manager,
      );

      const pago = await this.pagos.registrarCobroPresencial(manager, {
        pedidoId: pedido.id,
        tipo: TipoPago.Sena,
        monto: presupuesto.sena,
        medio: medioPago,
        montoRecibido:
          medioPago === NombreMedioPago.Efectivo
            ? (montoRecibido ?? null)
            : null,
        comprobante: aTexto(comprobante),
        ahora,
      });

      return {
        pedidoId: pedido.id,
        numeroPedido: pedido.numeroPedido,
        total: presupuesto.total,
        sena: presupuesto.sena,
        saldo: presupuesto.saldo,
        cobro: {
          medioPago,
          monto: pago.monto,
          montoRecibido: pago.montoRecibido,
          vuelto,
          comprobante: pago.comprobante,
        },
      };
    });
  }

  /** Solo se le toma un pedido a un cliente activo con teléfono para avisarle. */
  private async verificarCliente(clienteId: string): Promise<void> {
    const cliente = await this.clientes.buscarConPersona(clienteId);
    if (!cliente) {
      throw new ErrorDeNegocio(
        'No encontramos al cliente. Buscalo de nuevo.',
        404,
        'NO_ENCONTRADO',
      );
    }
    if (cliente.estado !== EstadoCliente.Activo) {
      throw new ErrorDeNegocio(
        'El cliente está dado de baja. Un Administrador tiene que reactivarlo para tomarle un pedido.',
        409,
      );
    }
    if (!cliente.persona.telefono) {
      throw new ErrorDeNegocio(
        'El cliente no tiene teléfono cargado. Agregalo en su ficha antes de tomarle el pedido.',
        409,
      );
    }
  }

  private async calcular(
    datos: PresupuestoPresencialDto,
    config: ConfiguracionSistema,
  ): Promise<Calculo> {
    this.solicitudes.validarCoherencia(datos);
    const costos = leerCostosDeTorta(datos.tipoPedido, datos);
    if (costos && config.costoManoObraHora <= 0) {
      throw new ErrorDeNegocio(
        'Todavía no está cargado el valor de la hora de trabajo. El Administrador tiene que cargarlo en "Parámetros".',
        409,
      );
    }
    const { vista, lineas } = await this.solicitudes.calcular(
      datos,
      config.porcentajeSenaDefecto,
      true,
    );
    const precios = calcularPresupuesto({
      precioBaseTorta: vista.precioBaseTorta,
      costos,
      valorHora: config.costoManoObraHora,
      subtotalMesaDulce: vista.subtotalMesaDulce,
      porcentajeSena: config.porcentajeSenaDefecto,
    });
    return {
      presupuesto: {
        ...vista,
        totalEstimado: precios.total,
        senaEstimada: precios.sena,
        manoObra: precios.manoObra,
        subtotalEstimacion: precios.subtotalEstimacion,
        total: precios.total,
        sena: precios.sena,
        saldo: precios.saldo,
        porcentajeSena: config.porcentajeSenaDefecto,
        valorHora: config.costoManoObraHora,
      },
      costos,
      lineas,
    };
  }
}
