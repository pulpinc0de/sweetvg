import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { fechaLocalISO, sumarDias } from '../../../common/utils/fechas';
import type { Configuracion } from '../../../config/configuracion';
import { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import { CorreoService } from '../../../integraciones/correo/correo.service';
import {
  plantillaClienteSinAviso,
  plantillaSolicitudConfirmada,
  plantillaSolicitudRechazada,
} from '../../../integraciones/correo/plantillas/respuesta-solicitud.plantilla';
import { EstadoCliente } from '../../clientes/entities/cliente.entity';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { ConfiguracionSistema } from '../../reportes-automatizaciones/configuracion/entities/configuracion-sistema.entity';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import {
  RellenoTorta,
  SaborTorta,
  FormaTorta,
} from '../pedidos/entities/piso-torta.entity';
import { PedidosService } from '../pedidos/pedidos.service';
import { ConfirmarSolicitudDto } from './dto/confirmar-solicitud.dto';
import type { EstimarCostoDto } from './dto/estimar-costo.dto';
import {
  MOTIVOS_DE_RECHAZO,
  type RechazarSolicitudDto,
} from './dto/rechazar-solicitud.dto';
import {
  TipoPedido,
  type SolicitudPedidoOnline,
} from './entities/solicitud-pedido-online.entity';
import { SolicitudesNegocioService } from './solicitudes-negocio.service';
import {
  calcularLineaDeMesaDulce,
  calcularPresupuesto,
  calcularTorta,
  incluyeMesaDulce,
  incluyeTorta,
  porcionesDePeso,
  sumarSubtotales,
  type CostosDeTorta,
  type Presupuesto,
} from './solicitudes.calculos';
import {
  ETIQUETAS_CUBIERTA,
  ETIQUETAS_FORMA,
  ETIQUETAS_RELLENO,
  ETIQUETAS_SABOR,
  ETIQUETAS_TAMANO,
  ETIQUETAS_TIPO_PEDIDO,
  PRESENTACION_POR_KILO,
  PRODUCTO_DE_CUBIERTA,
} from './solicitudes.opciones';

const MS_POR_MINUTO = 60_000;

const solicitudNoEncontrada = () =>
  new ErrorDeNegocio('No encontramos esa solicitud.', 404, 'NO_ENCONTRADO');
const yaProcesada = () =>
  new ErrorDeNegocio(
    'Esta solicitud ya fue procesada por otra persona. Actualizá la bandeja.',
    409,
  );

/** Una fila de la bandeja de "Solicitudes Pendientes". */
export interface SolicitudPendiente {
  id: string;
  numeroSolicitud: number;
  cliente: string;
  tipoPedido: string;
  tipoPedidoEtiqueta: string;
  fechaSolicitud: Date;
  fechaRetiroSolicitada: Date;
  fechaLimiteRespuesta: Date;
  /** Cuánto falta para que venza el plazo de respuesta, calculado por el servidor. */
  minutosParaResponder: number;
}

/** El cálculo del precio que se le muestra al operador. Todo lo calcula el servidor. */
export interface PresupuestoVista extends Presupuesto {
  precioBaseTorta: number | null;
  subtotalMesaDulce: number | null;
  costoDiseno: number;
  montoInsumosEspeciales: number;
  horasManoObra: number;
  /** El valor de la hora de trabajo vigente. */
  valorHora: number;
  porcentajeSena: number;
}

export interface DetalleDeSolicitud extends SolicitudPendiente {
  estado: string;
  cliente: string;
  contacto: { telefono: string | null; email: string | null };
  cubierta: string | null;
  tematica: string | null;
  dedicatoria: string | null;
  pisos: {
    numeroPiso: number;
    forma: string;
    tamano: string;
    pesoKg: number;
    porciones: number;
    sabor: string;
    relleno: string;
  }[];
  items: {
    productoId: string;
    nombre: string;
    cantidad: number;
    precioUnitario: number;
    subtotal: number;
  }[];
  imagenes: { ruta: string; url: string }[];
  pesoTotalKg: number;
  porcionesTotales: number;
  /** El precio base de la torta (peso por precio del kilo), nulo si no incluye torta. */
  precioBaseTorta: number | null;
  subtotalMesaDulce: number | null;
  /** Si hay que completar la estimación de costo (el pedido incluye torta). */
  requiereEstimacion: boolean;
  valorHora: number;
  porcentajeSena: number;
  /** Si se puede confirmar o rechazar; si no, por qué. */
  puedeProcesarse: boolean;
  motivoNoProcesable: string | null;
}

export interface SolicitudConfirmada {
  pedidoId: string;
  numeroPedido: number;
  total: number;
  montoSena: number;
  fechaLimiteSena: Date;
  /** Falso si no se pudo mandar el correo: el cliente igual la ve en "Mis Pedidos". */
  correoEnviado: boolean;
}

/**
 * La gestión que hace el personal del negocio de las solicitudes que llegan de la tienda:
 * revisarlas, confirmarlas (con la estimación de costo) o rechazarlas. Confirmar crea el pedido.
 */
@Injectable()
export class GestionSolicitudesService {
  private readonly logger = new Logger(GestionSolicitudesService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly dataSource: DataSource,
    private readonly solicitudes: SolicitudesNegocioService,
    private readonly pedidos: PedidosService,
    private readonly configuracion: ConfiguracionService,
    private readonly productos: ProductosService,
    private readonly almacenamiento: AlmacenamientoService,
    private readonly correo: CorreoService,
    private readonly usuarios: UsuariosService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  /** Las solicitudes que esperan respuesta y siguen en plazo, de la más antigua a la más nueva. */
  async bandeja(): Promise<SolicitudPendiente[]> {
    const ahora = new Date();
    const pendientes = await this.solicitudes.listarPendientesEnPlazo(ahora);
    return pendientes.map((s) => this.aFila(s, ahora));
  }

  async detalle(id: string): Promise<DetalleDeSolicitud> {
    const solicitud = await this.solicitudes.buscarCompleta(id);
    if (!solicitud) throw solicitudNoEncontrada();
    const [config, precioPorKilo, imagenes] = await Promise.all([
      this.configuracion.obtener(),
      this.precioPorKilo(solicitud),
      this.firmarImagenes(solicitud.imagenesReferencia),
    ]);
    const ahora = new Date();
    const lineas = solicitud.items.map((item) => ({
      productoId: item.producto.id,
      nombre: item.producto.nombre,
      ...calcularLineaDeMesaDulce(item.cantidad, item.precioUnitarioVigente),
    }));
    const pisos = solicitud.pisos.map((piso) => ({
      numeroPiso: piso.numeroPiso,
      forma:
        piso.forma === FormaTorta.Otra && piso.formaPersonalizada
          ? piso.formaPersonalizada
          : ETIQUETAS_FORMA[piso.forma],
      tamano: ETIQUETAS_TAMANO[piso.tamano] ?? piso.tamano,
      pesoKg: piso.pesoKg,
      porciones: porcionesDePeso(piso.pesoKg),
      sabor:
        piso.sabor === SaborTorta.Otro && piso.saborPersonalizado
          ? piso.saborPersonalizado
          : ETIQUETAS_SABOR[piso.sabor],
      relleno:
        piso.relleno === RellenoTorta.Otro && piso.rellenoPersonalizado
          ? piso.rellenoPersonalizado
          : ETIQUETAS_RELLENO[piso.relleno],
    }));
    const torta = calcularTorta(
      solicitud.pisos.map((p) => p.pesoKg),
      precioPorKilo ?? 0,
    );
    const motivoNoProcesable = this.motivoNoProcesable(solicitud, ahora);
    return {
      ...this.aFila(solicitud, ahora),
      estado: solicitud.estado,
      contacto: {
        telefono: solicitud.cliente.persona.telefono,
        email: solicitud.cliente.persona.email,
      },
      cubierta: solicitud.cubierta
        ? ETIQUETAS_CUBIERTA[solicitud.cubierta]
        : null,
      tematica: solicitud.tematica,
      dedicatoria: solicitud.dedicatoria,
      pisos,
      items: lineas,
      imagenes,
      pesoTotalKg: torta.pesoTotalKg,
      porcionesTotales: torta.porcionesTotales,
      precioBaseTorta:
        incluyeTorta(solicitud.tipoPedido) && precioPorKilo !== null
          ? torta.precioBase
          : null,
      subtotalMesaDulce: lineas.length > 0 ? sumarSubtotales(lineas) : null,
      requiereEstimacion: incluyeTorta(solicitud.tipoPedido),
      valorHora: config.costoManoObraHora,
      porcentajeSena: config.porcentajeSenaDefecto,
      puedeProcesarse: motivoNoProcesable === null,
      motivoNoProcesable,
    };
  }

  /** El precio completo con la estimación que está cargando el operador, sin guardar nada. */
  async presupuesto(
    id: string,
    datos: EstimarCostoDto,
  ): Promise<PresupuestoVista> {
    const solicitud = await this.solicitudes.buscarCompleta(id);
    if (!solicitud) throw solicitudNoEncontrada();
    const config = await this.configuracion.obtener();
    return this.calcularPresupuesto(solicitud, datos, config);
  }

  /** Confirma la solicitud: crea el pedido pendiente de seña, fija el plazo para pagarla y avisa al cliente. */
  async confirmar(
    usuarioId: string,
    id: string,
    datos: ConfirmarSolicitudDto,
  ): Promise<SolicitudConfirmada> {
    const solicitud = await this.solicitudes.buscarCompleta(id);
    if (!solicitud) throw solicitudNoEncontrada();
    const ahora = new Date();
    this.verificarProcesable(solicitud, ahora);
    if (solicitud.cliente.estado !== EstadoCliente.Activo) {
      throw new ErrorDeNegocio(
        'La cuenta del cliente no está activa: no se puede confirmar la solicitud.',
        409,
      );
    }
    const config = await this.configuracion.obtener();
    await this.verificarQueSigueSiendoPosible(solicitud, config);
    const presupuesto = await this.calcularPresupuesto(
      solicitud,
      datos,
      config,
    );
    const costos = this.costosDe(solicitud.tipoPedido, datos);

    const pedido = await this.dataSource.transaction(async (manager) => {
      // Con la fila tomada, si otro operador la procesó mientras tanto, acá se entera.
      if (!(await this.solicitudes.tomarPendiente(manager, id))) {
        throw yaProcesada();
      }
      const nuevo = await this.pedidos.crearDesdeSolicitud(manager, {
        solicitud,
        montoTotal: presupuesto.total,
        montoSena: presupuesto.sena,
        porcentajeSena: config.porcentajeSenaDefecto,
        fechaLimiteSena: new Date(
          ahora.getTime() + config.plazoPagoSenaHoras * 60 * MS_POR_MINUTO,
        ),
        notaParaCliente: datos.notaParaCliente || null,
        estimacion: costos
          ? {
              costoDiseno: costos.costoDiseno,
              descripcionInsumosEspeciales:
                datos.descripcionInsumosEspeciales || null,
              montoInsumosEspeciales: costos.montoInsumosEspeciales,
              horasManoObra: costos.horasManoObra,
              valorHoraAplicado: config.costoManoObraHora,
            }
          : null,
        usuarioId,
        ahora,
      });
      await this.solicitudes.marcarConfirmada(manager, id, usuarioId, ahora);
      return nuevo;
    });

    const correoEnviado = await this.avisarConfirmacion(
      solicitud,
      pedido.numeroPedido,
      presupuesto,
      pedido.fechaLimiteSena as Date,
      datos.notaParaCliente || null,
    );
    return {
      pedidoId: pedido.id,
      numeroPedido: pedido.numeroPedido,
      total: presupuesto.total,
      montoSena: presupuesto.sena,
      fechaLimiteSena: pedido.fechaLimiteSena as Date,
      correoEnviado,
    };
  }

  /** Rechaza la solicitud con su motivo y avisa al cliente. No hay cobros ni reintegros. */
  async rechazar(
    usuarioId: string,
    id: string,
    datos: RechazarSolicitudDto,
  ): Promise<{ correoEnviado: boolean }> {
    const solicitud = await this.solicitudes.buscarCompleta(id);
    if (!solicitud) throw solicitudNoEncontrada();
    const ahora = new Date();
    this.verificarProcesable(solicitud, ahora);
    const mensaje = datos.mensaje?.trim() || null;
    if (datos.motivo === 'Otro' && !mensaje) {
      throw new ErrorDeCampo(
        'mensaje',
        'Escribí un mensaje para el cliente explicando el motivo.',
      );
    }
    const motivo = MOTIVOS_DE_RECHAZO[datos.motivo];

    await this.dataSource.transaction(async (manager) => {
      if (!(await this.solicitudes.tomarPendiente(manager, id))) {
        throw yaProcesada();
      }
      await this.solicitudes.marcarRechazada(manager, id, {
        usuarioId,
        ahora,
        motivo,
        mensaje,
      });
    });

    const persona = solicitud.cliente.persona;
    const correoEnviado = persona.email
      ? await this.enviarAlCliente(
          plantillaSolicitudRechazada({
            para: persona.email,
            nombre: persona.nombre,
            numeroSolicitud: solicitud.numeroSolicitud,
            motivo,
            mensaje,
            enlace: `${this.urlFrontend}/pedir-torta`,
          }),
        )
      : false;
    if (!correoEnviado) {
      await this.avisarAlAdministrador(
        solicitud,
        `el rechazo de la solicitud N° ${solicitud.numeroSolicitud}`,
      );
    }
    return { correoEnviado };
  }

  private aFila(
    solicitud: SolicitudPedidoOnline,
    ahora: Date,
  ): SolicitudPendiente {
    const persona = solicitud.cliente.persona;
    return {
      id: solicitud.id,
      numeroSolicitud: solicitud.numeroSolicitud,
      cliente: `${persona.nombre} ${persona.apellido}`,
      tipoPedido: solicitud.tipoPedido,
      tipoPedidoEtiqueta: ETIQUETAS_TIPO_PEDIDO[solicitud.tipoPedido],
      fechaSolicitud: solicitud.fechaSolicitud,
      fechaRetiroSolicitada: solicitud.fechaRetiroSolicitada,
      fechaLimiteRespuesta: solicitud.fechaLimiteRespuesta,
      minutosParaResponder: Math.max(
        0,
        Math.floor(
          (solicitud.fechaLimiteRespuesta.getTime() - ahora.getTime()) /
            MS_POR_MINUTO,
        ),
      ),
    };
  }

  /** Por qué una solicitud ya no se puede confirmar ni rechazar, o null si todavía se puede. */
  private motivoNoProcesable(
    solicitud: SolicitudPedidoOnline,
    ahora: Date,
  ): string | null {
    if (solicitud.estado !== 'Pendiente') {
      return 'Esta solicitud ya fue procesada.';
    }
    if (solicitud.fechaLimiteRespuesta.getTime() < ahora.getTime()) {
      return 'Venció el plazo de respuesta: ya figura como vencida y el cliente puede reenviarla.';
    }
    return null;
  }

  private verificarProcesable(
    solicitud: SolicitudPedidoOnline,
    ahora: Date,
  ): void {
    if (solicitud.estado !== 'Pendiente') throw yaProcesada();
    const motivo = this.motivoNoProcesable(solicitud, ahora);
    if (motivo) throw new ErrorDeNegocio(motivo, 409);
  }

  /** La fecha de retiro y los productos de mesa dulce tienen que seguir sirviendo hoy; si no, hay que rechazarla. */
  private async verificarQueSigueSiendoPosible(
    solicitud: SolicitudPedidoOnline,
    config: ConfiguracionSistema,
  ): Promise<void> {
    const hoy = fechaLocalISO();
    const dias = this.anticipacionDias(solicitud.tipoPedido, config);
    const retiro = fechaLocalISO(solicitud.fechaRetiroSolicitada);
    if (retiro < sumarDias(hoy, dias)) {
      throw new ErrorDeNegocio(
        'La fecha de retiro ya no cumple la anticipación mínima. Rechazá la solicitud para que el cliente envíe una nueva con otra fecha.',
        409,
      );
    }
    const periodos = await this.configuracion.periodosNoLaborablesDesde(hoy);
    if (
      periodos.some((p) => retiro >= p.fechaDesde && retiro <= p.fechaHasta)
    ) {
      throw new ErrorDeNegocio(
        'La fecha de retiro cae en un período no laborable. Rechazá la solicitud para que el cliente envíe una nueva con otra fecha.',
        409,
      );
    }
    if (incluyeMesaDulce(solicitud.tipoPedido)) {
      const ofrecidos = new Set(
        (await this.productos.listarDeMesaDulce()).map((p) => p.id),
      );
      const desactivado = solicitud.items.find(
        (item) => !ofrecidos.has(item.producto.id),
      );
      if (desactivado) {
        throw new ErrorDeNegocio(
          `El producto "${desactivado.producto.nombre}" de la mesa dulce ya no está disponible. Rechazá la solicitud.`,
          409,
        );
      }
    }
  }

  private anticipacionDias(
    tipo: TipoPedido,
    config: ConfiguracionSistema,
  ): number {
    if (tipo === TipoPedido.Torta) return config.anticipacionMinimaTortaDias;
    if (tipo === TipoPedido.MesaDulce) {
      return config.anticipacionMinimaMesaDulceDias;
    }
    return config.anticipacionMinimaTortaMesaDulceDias;
  }

  /** Los costos que carga el operador, ya validados; nulo si el pedido no incluye torta. */
  private costosDe(
    tipo: TipoPedido,
    datos: EstimarCostoDto,
  ): CostosDeTorta | null {
    if (!incluyeTorta(tipo)) return null;
    if (datos.horasManoObra === undefined) {
      throw new ErrorDeCampo(
        'horasManoObra',
        'Indicá las horas de trabajo: tienen que ser mayores a cero.',
      );
    }
    const monto = datos.montoInsumosEspeciales ?? 0;
    if (monto > 0 && !datos.descripcionInsumosEspeciales) {
      throw new ErrorDeCampo(
        'descripcionInsumosEspeciales',
        'Describí los insumos especiales que estás cobrando.',
      );
    }
    return {
      costoDiseno: datos.costoDiseno ?? 0,
      montoInsumosEspeciales: monto,
      horasManoObra: datos.horasManoObra,
    };
  }

  private async calcularPresupuesto(
    solicitud: SolicitudPedidoOnline,
    datos: EstimarCostoDto,
    config: ConfiguracionSistema,
  ): Promise<PresupuestoVista> {
    const costos = this.costosDe(solicitud.tipoPedido, datos);
    if (costos && config.costoManoObraHora <= 0) {
      throw new ErrorDeNegocio(
        'Todavía no está cargado el valor de la hora de trabajo. El Administrador tiene que cargarlo en "Parámetros".',
        409,
      );
    }
    const conTorta = incluyeTorta(solicitud.tipoPedido);
    let precioBaseTorta: number | null = null;
    if (conTorta) {
      const precioPorKilo = await this.precioPorKilo(solicitud);
      if (precioPorKilo === null) {
        throw new ErrorDeNegocio(
          'No está cargado el precio del kilo de la cubierta elegida.',
          409,
        );
      }
      precioBaseTorta = calcularTorta(
        solicitud.pisos.map((p) => p.pesoKg),
        precioPorKilo,
      ).precioBase;
    }
    const lineas = solicitud.items.map((item) =>
      calcularLineaDeMesaDulce(item.cantidad, item.precioUnitarioVigente),
    );
    const subtotalMesaDulce =
      lineas.length > 0 ? sumarSubtotales(lineas) : null;
    const presupuesto = calcularPresupuesto({
      precioBaseTorta,
      costos,
      valorHora: config.costoManoObraHora,
      subtotalMesaDulce,
      porcentajeSena: config.porcentajeSenaDefecto,
    });
    return {
      ...presupuesto,
      precioBaseTorta,
      subtotalMesaDulce,
      costoDiseno: costos?.costoDiseno ?? 0,
      montoInsumosEspeciales: costos?.montoInsumosEspeciales ?? 0,
      horasManoObra: costos?.horasManoObra ?? 0,
      valorHora: config.costoManoObraHora,
      porcentajeSena: config.porcentajeSenaDefecto,
    };
  }

  private async precioPorKilo(
    solicitud: SolicitudPedidoOnline,
  ): Promise<number | null> {
    if (!solicitud.cubierta) return null;
    const presentacion = await this.productos.buscarPresentacionPorNombre(
      PRODUCTO_DE_CUBIERTA[solicitud.cubierta],
      PRESENTACION_POR_KILO,
    );
    return presentacion?.precioVenta ?? null;
  }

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

  /** Avisa al cliente que su solicitud se confirmó. Si no se puede, le avisa al Administrador para que lo llame. */
  private async avisarConfirmacion(
    solicitud: SolicitudPedidoOnline,
    numeroPedido: number,
    presupuesto: PresupuestoVista,
    fechaLimiteSena: Date,
    nota: string | null,
  ): Promise<boolean> {
    const persona = solicitud.cliente.persona;
    const enviado = persona.email
      ? await this.enviarAlCliente(
          plantillaSolicitudConfirmada({
            para: persona.email,
            nombre: persona.nombre,
            numeroSolicitud: solicitud.numeroSolicitud,
            numeroPedido,
            total: presupuesto.total,
            montoSena: presupuesto.sena,
            fechaLimiteSena,
            retiro: solicitud.fechaRetiroSolicitada,
            nota,
            enlace: `${this.urlFrontend}/mis-pedidos`,
          }),
        )
      : false;
    if (!enviado) {
      await this.avisarAlAdministrador(
        solicitud,
        `la confirmación de la solicitud N° ${solicitud.numeroSolicitud}`,
      );
    }
    return enviado;
  }

  private async enviarAlCliente(
    mensaje: Parameters<CorreoService['enviar']>[0],
  ): Promise<boolean> {
    try {
      await this.correo.enviar(mensaje);
      return true;
    } catch {
      // CorreoService ya registró el motivo; la respuesta queda guardada y visible para el cliente.
      return false;
    }
  }

  /** La alerta interna cuando no se pudo avisar por correo: llega por correo a los Administradores. */
  private async avisarAlAdministrador(
    solicitud: SolicitudPedidoOnline,
    que: string,
  ): Promise<void> {
    const persona = solicitud.cliente.persona;
    const administradores = await this.usuarios.listarAdministradoresActivos();
    if (administradores.length === 0) {
      this.logger.warn(
        `No se pudo enviar ${que} y no hay un Administrador con correo para avisarle.`,
      );
      return;
    }
    for (const administrador of administradores) {
      await this.enviarAlCliente(
        plantillaClienteSinAviso({
          para: administrador.email,
          nombre: administrador.nombre,
          que,
          cliente: `${persona.nombre} ${persona.apellido}`,
          telefono: persona.telefono,
        }),
      );
    }
  }
}
