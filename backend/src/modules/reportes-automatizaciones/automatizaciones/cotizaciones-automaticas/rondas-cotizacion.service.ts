import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeCampos,
  ErrorDeNegocio,
} from '../../../../common/errores/excepciones';
import {
  formatearMonto,
  multiplicarMonto,
  sumarMontos,
} from '../../../../common/utils/dinero';
import { formatearFechaHora } from '../../../../common/utils/fechas';
import { hashearToken } from '../../../../common/utils/hash-token';
import type { Configuracion } from '../../../../config/configuracion';
import { CorreoService } from '../../../../integraciones/correo/correo.service';
import {
  formatearCantidad,
  plantillaEncargoAProveedor,
  plantillaRondaCerradaParaAdministrador,
} from '../../../../integraciones/correo/plantillas/solicitud-cotizacion.plantilla';
import {
  sumarCantidades,
  restarCantidades,
} from '../../../inventario-catalogo/insumos/cantidades';
import {
  promediarCalificaciones,
  type PromedioDeCalificaciones,
} from '../../../inventario-catalogo/proveedores/calificaciones.calculos';
import {
  EstadoRondaCotizacion,
  type RondaCotizacion,
} from '../../../inventario-catalogo/proveedores/entities/ronda-cotizacion.entity';
import {
  EstadoSolicitudCotizacion,
  type SolicitudCotizacion,
} from '../../../inventario-catalogo/proveedores/entities/solicitud-cotizacion.entity';
import { RondasCotizacionDatosService } from '../../../inventario-catalogo/proveedores/rondas-cotizacion-datos.service';
import { ETIQUETAS_ESTADO_SDC } from '../../reportes/dto/respuesta-reporte-stock.dto';
import { UsuariosService } from '../../../seguridad-acceso/empleados/usuarios.service';
import { ConfiguracionService } from '../../configuracion/configuracion.service';
import { CotizacionesAutomaticasService } from './cotizaciones-automaticas.service';
import { adjudicar, type Oferta } from './cotizaciones.calculos';
import type { CalificarEncargoDto } from './dto/calificar-encargo.dto';
import type { ResponderCotizacionDto } from './dto/responder-cotizacion.dto';
import type {
  CotizacionParaProveedor,
  InsumoDeLaRonda,
  RondaDetalle,
  RondaResumen,
  SolicitudDeLaRonda,
} from './dto/respuesta-rondas.dto';

const ETIQUETAS_RONDA: Record<EstadoRondaCotizacion, string> = {
  Abierta: 'Esperando precios',
  Cerrada: 'Para encargar',
  Encargada: 'Encargada',
};

const enlaceInvalido = () =>
  new ErrorDeNegocio(
    'Este enlace no es válido. Revisá que esté completo o pedile a SweetVG uno nuevo.',
    404,
    'NO_ENCONTRADO',
  );
const rondaNoEncontrada = () =>
  new ErrorDeNegocio('No encontramos esa cotización.', 404, 'NO_ENCONTRADO');
const solicitudNoEncontrada = () =>
  new ErrorDeNegocio(
    'No encontramos esa solicitud de cotización.',
    404,
    'NO_ENCONTRADO',
  );

/** Si una solicitud ya tiene la respuesta del proveedor. */
const respondio = (s: SolicitudCotizacion) => s.fechaRespuesta !== null;

/**
 * Las rondas de cotización (decisión del 20/11/2026): los proveedores cargan precio y cantidad
 * con su enlace; al responder todos o vencer el plazo, la ronda se cierra y se reparte cada insumo
 * (menor precio, después mejor calificación, después quien respondió antes). Con el encargo
 * automático se les encarga solo a los que ganaron; si no, lo hace el Administrador.
 */
@Injectable()
export class RondasCotizacionService {
  private readonly logger = new Logger(RondasCotizacionService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly dataSource: DataSource,
    private readonly datos: RondasCotizacionDatosService,
    private readonly cotizaciones: CotizacionesAutomaticasService,
    private readonly configuracion: ConfiguracionService,
    private readonly correo: CorreoService,
    private readonly usuarios: UsuariosService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  // ---------------------------------------------------------------------------------------------
  // El proveedor, con su enlace
  // ---------------------------------------------------------------------------------------------

  async verComoProveedor(
    token: string,
    ahora = new Date(),
  ): Promise<CotizacionParaProveedor> {
    const solicitud = await this.buscarPorToken(token);
    const motivo = this.motivoCerrada(solicitud, ahora);
    return {
      numeroSdc: solicitud.numeroSdc,
      proveedor: solicitud.proveedor.nombre,
      fechaVencimiento: solicitud.fechaVencimiento as Date,
      abierta: motivo === null,
      motivoCerrada: motivo,
      fechaRespuesta: solicitud.fechaRespuesta,
      items: solicitud.detalles.map((d) => ({
        detalleId: d.id,
        insumo: d.insumo.nombre,
        unidad: d.insumo.unidadMedida.sigla,
        cantidadSolicitada: d.cantidadSolicitada,
        precioUnitario: d.precioUnitarioCotizado,
        cantidadOfrecida: d.cantidadOfrecida,
        noLoTengo: respondio(solicitud) && d.precioUnitarioCotizado === null,
      })),
    };
  }

  /**
   * Guarda lo que cotizó el proveedor: precio y cantidad de cada insumo, o que no lo tiene. Puede
   * corregirlo mientras la ronda siga abierta y el enlace no haya vencido. Si con esta respuesta
   * ya respondieron todos, la ronda se cierra.
   */
  async responder(
    token: string,
    datos: ResponderCotizacionDto,
  ): Promise<CotizacionParaProveedor> {
    const ahora = new Date();
    const solicitud = await this.buscarPorToken(token);
    const motivo = this.motivoCerrada(solicitud, ahora);
    if (motivo) throw new ErrorDeNegocio(motivo, 409);

    const respuestas = this.validarRespuesta(solicitud, datos);
    const ronda = solicitud.ronda as RondaCotizacion;
    await this.dataSource.transaction(async (manager) => {
      // Con la ronda tomada, no se cierra justo mientras se guarda la respuesta.
      await this.datos.bloquear(manager, ronda.id);
      const actual = await this.datos.buscarCompleta(ronda.id, manager);
      if (actual?.estado !== EstadoRondaCotizacion.Abierta) {
        throw new ErrorDeNegocio(
          'Esta cotización ya se cerró: no se pueden cambiar los precios. Gracias por responder.',
          409,
        );
      }
      await this.datos.guardarRespuesta(
        manager,
        solicitud.id,
        respuestas,
        ahora,
      );
    });

    const completa = await this.datos.buscarCompleta(ronda.id);
    if (completa?.solicitudes.every(respondio)) {
      await this.cerrarRonda(ronda.id, new Date());
    }
    return this.verComoProveedor(token);
  }

  private async buscarPorToken(token: string): Promise<SolicitudCotizacion> {
    if (!/^[\w-]{20,100}$/.test(token)) throw enlaceInvalido();
    const solicitud = await this.datos.buscarPorToken(hashearToken(token));
    if (!solicitud?.ronda || !solicitud.fechaVencimiento) {
      throw enlaceInvalido();
    }
    return solicitud;
  }

  private motivoCerrada(
    solicitud: SolicitudCotizacion,
    ahora: Date,
  ): string | null {
    if (solicitud.ronda?.estado !== EstadoRondaCotizacion.Abierta) {
      return respondio(solicitud)
        ? 'Esta cotización ya se cerró. Gracias por responder.'
        : 'Esta cotización ya se cerró: no se pueden cargar precios.';
    }
    if ((solicitud.fechaVencimiento as Date) <= ahora) {
      return `El plazo para cotizar venció el ${formatearFechaHora(solicitud.fechaVencimiento as Date)} hs. Si necesitás más tiempo, pedile a SweetVG un enlace nuevo.`;
    }
    return null;
  }

  /** Cada insumo de la solicitud, una sola vez, con precio y cantidad o "no lo tengo". */
  private validarRespuesta(
    solicitud: SolicitudCotizacion,
    datos: ResponderCotizacionDto,
  ) {
    const propios = new Set(solicitud.detalles.map((d) => d.id));
    const respondidos = new Set(datos.items.map((i) => i.detalleId));
    if (
      respondidos.size !== datos.items.length ||
      respondidos.size !== propios.size ||
      [...respondidos].some((id) => !propios.has(id))
    ) {
      throw new ErrorDeCampo(
        'items',
        'Completá cada insumo de la solicitud una sola vez.',
      );
    }
    const errores: Record<string, string[]> = {};
    const respuestas = datos.items.map((item, indice) => {
      if (item.noLoTengo) {
        return {
          detalleId: item.detalleId,
          precioUnitarioCotizado: null,
          cantidadOfrecida: 0,
        };
      }
      if (item.precioUnitario === undefined) {
        errores[`items.${indice}.precioUnitario`] = [
          'Indicá el precio por unidad, o marcá que no lo tenés.',
        ];
      }
      if (item.cantidadOfrecida === undefined) {
        errores[`items.${indice}.cantidadOfrecida`] = [
          'Indicá cuánto podés entregar, o marcá que no lo tenés.',
        ];
      }
      return {
        detalleId: item.detalleId,
        precioUnitarioCotizado: item.precioUnitario ?? null,
        cantidadOfrecida: item.cantidadOfrecida ?? 0,
      };
    });
    if (Object.keys(errores).length > 0) throw new ErrorDeCampos(errores);
    return respuestas;
  }

  // ---------------------------------------------------------------------------------------------
  // El panel
  // ---------------------------------------------------------------------------------------------

  async listar(
    pagina: number,
    limite: number,
  ): Promise<{
    items: RondaResumen[];
    total: number;
    pagina: number;
    limite: number;
  }> {
    const { filas, total } = await this.datos.listar(pagina, limite);
    return {
      items: filas.map((ronda) => ({
        ...this.resumen(ronda),
        insumos: [
          ...new Set(
            ronda.solicitudes.flatMap((s) =>
              s.detalles.map((d) => d.insumo.nombre),
            ),
          ),
        ].sort((a, b) => a.localeCompare(b, 'es')),
      })),
      total,
      pagina,
      limite,
    };
  }

  async detalle(id: string, avisos: string[] = []): Promise<RondaDetalle> {
    const ronda = await this.datos.buscarCompleta(id);
    if (!ronda) throw rondaNoEncontrada();
    const promedios = await this.promediosDe(ronda);
    const hayAdjudicacion = ronda.solicitudes.some((s) =>
      s.detalles.some((d) => (d.cantidadEncargada ?? 0) > 0),
    );
    return {
      ...this.resumen(ronda),
      insumos: this.compararInsumos(ronda, promedios),
      solicitudes: ronda.solicitudes.map((s) =>
        this.vistaDeSolicitud(s, ronda, promedios),
      ),
      acciones: {
        cerrar: ronda.estado === EstadoRondaCotizacion.Abierta,
        encargar:
          ronda.estado === EstadoRondaCotizacion.Cerrada && hayAdjudicacion,
      },
      avisos,
    };
  }

  /** El Administrador cierra la ronda antes de que venza (por ejemplo, ya respondieron los que importan). */
  async cerrar(id: string): Promise<RondaDetalle> {
    const ronda = await this.datos.buscarCompleta(id);
    if (!ronda) throw rondaNoEncontrada();
    if (ronda.estado !== EstadoRondaCotizacion.Abierta) {
      throw new ErrorDeNegocio('Esta cotización ya está cerrada.', 409);
    }
    const avisos = await this.cerrarRonda(id, new Date());
    return this.detalle(id, avisos);
  }

  /** El Administrador encarga lo adjudicado a cada proveedor que ganó. */
  async encargar(id: string): Promise<RondaDetalle> {
    const ronda = await this.datos.buscarCompleta(id);
    if (!ronda) throw rondaNoEncontrada();
    if (ronda.estado === EstadoRondaCotizacion.Abierta) {
      throw new ErrorDeNegocio(
        'Primero cerrá la cotización para ver a quién se le encarga.',
        409,
      );
    }
    if (ronda.estado === EstadoRondaCotizacion.Encargada) {
      throw new ErrorDeNegocio('Esta cotización ya se encargó.', 409);
    }
    const avisos = await this.encargarRonda(id, new Date());
    return this.detalle(id, avisos);
  }

  /** Un enlace nuevo para el proveedor, con un plazo nuevo. Solo mientras la ronda esté abierta. */
  async reenviarEnlace(solicitudId: string): Promise<RondaDetalle> {
    const solicitud = await this.datos.buscarSolicitud(solicitudId);
    if (!solicitud?.ronda) throw solicitudNoEncontrada();
    if (solicitud.ronda.estado !== EstadoRondaCotizacion.Abierta) {
      throw new ErrorDeNegocio(
        'La cotización ya se cerró: no se puede reenviar el enlace.',
        409,
      );
    }
    const { horasValidezCotizacion } = await this.configuracion.obtener();
    const vence = new Date(Date.now() + horasValidezCotizacion * 3_600_000);
    const enviado = await this.cotizaciones.reenviarEnlace(solicitud, vence);
    return this.detalle(
      solicitud.ronda.id,
      enviado
        ? [
            `Se le envió a ${solicitud.proveedor.nombre} un enlace nuevo, válido hasta el ${formatearFechaHora(vence)} hs.`,
          ]
        : [
            `No se pudo enviar el correo a ${solicitud.proveedor.nombre}. Comunicate con el proveedor.`,
          ],
    );
  }

  /** La calificación de un encargo: despacho, precio y calidad. Se puede cambiar. */
  async calificar(
    solicitudId: string,
    datos: CalificarEncargoDto,
  ): Promise<RondaDetalle> {
    const solicitud = await this.datos.buscarSolicitud(solicitudId);
    if (!solicitud?.ronda) throw solicitudNoEncontrada();
    if (!solicitud.fechaEncargo) {
      throw new ErrorDeNegocio(
        'Solo se califica un encargo: a este proveedor no se le encargó nada en esta cotización.',
        409,
      );
    }
    await this.datos.calificar(solicitudId, datos, new Date());
    return this.detalle(solicitud.ronda.id);
  }

  /** Para el proceso automático: cierra las rondas cuyo plazo venció. Devuelve cuántas cerró. */
  async cerrarVencidas(ahora = new Date()): Promise<number> {
    let cerradas = 0;
    for (const id of await this.datos.abiertasVencidas(ahora)) {
      try {
        await this.cerrarRonda(id, ahora);
        cerradas++;
      } catch (error) {
        this.logger.error(
          `No se pudo cerrar la ronda de cotización ${id}: se reintenta en la próxima corrida.`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
    return cerradas;
  }

  // ---------------------------------------------------------------------------------------------
  // Cierre y encargo
  // ---------------------------------------------------------------------------------------------

  /**
   * Cierra la ronda: lo que no se respondió queda vencido y se reparte cada insumo entre las
   * ofertas. Con el encargo automático se encarga en el acto. Avisa a los administradores.
   * Devuelve los avisos para quien lo pidió (correos que no salieron).
   */
  private async cerrarRonda(id: string, ahora: Date): Promise<string[]> {
    const adjudicados = await this.dataSource.transaction(async (manager) => {
      await this.datos.bloquear(manager, id);
      const ronda = await this.datos.buscarCompleta(id, manager);
      if (!ronda) throw rondaNoEncontrada();
      if (ronda.estado !== EstadoRondaCotizacion.Abierta) return null;
      await this.datos.marcarVencidasSinRespuesta(manager, id);
      const adjudicado = this.adjudicarRonda(
        ronda,
        await this.promediosDe(ronda),
      );
      await this.datos.guardarAdjudicacion(manager, adjudicado);
      await this.datos.cambiarEstadoRonda(
        manager,
        id,
        EstadoRondaCotizacion.Cerrada,
        ahora,
      );
      return adjudicado.size;
    });
    if (adjudicados === null) return [];

    const { encargoAutomaticoActivo } = await this.configuracion.obtener();
    const encargar = encargoAutomaticoActivo && adjudicados > 0;
    const problemas = encargar ? await this.encargarRonda(id, ahora) : [];
    await this.avisarCierre(id, encargar, problemas);
    return problemas;
  }

  /** Marca la ronda como encargada y le manda a cada ganador lo suyo. Devuelve los correos que no salieron. */
  private async encargarRonda(id: string, ahora: Date): Promise<string[]> {
    const ganadores = await this.dataSource.transaction(async (manager) => {
      await this.datos.bloquear(manager, id);
      const ronda = await this.datos.buscarCompleta(id, manager);
      if (!ronda) throw rondaNoEncontrada();
      if (ronda.estado !== EstadoRondaCotizacion.Cerrada) {
        throw new ErrorDeNegocio('Esta cotización ya se encargó.', 409);
      }
      const conEncargo = ronda.solicitudes.filter((s) =>
        s.detalles.some((d) => (d.cantidadEncargada ?? 0) > 0),
      );
      if (conEncargo.length === 0) {
        throw new ErrorDeNegocio(
          'Nadie cotizó lo que se pidió: no hay nada para encargar.',
          409,
        );
      }
      for (const solicitud of conEncargo) {
        await this.datos.marcarEncargo(manager, solicitud.id, ahora);
      }
      await this.datos.cambiarEstadoRonda(
        manager,
        id,
        EstadoRondaCotizacion.Encargada,
      );
      return conEncargo;
    });

    const problemas: string[] = [];
    for (const solicitud of ganadores) {
      try {
        await this.correo.enviar(
          plantillaEncargoAProveedor({
            para: solicitud.emailDestino,
            contacto: solicitud.proveedor.contacto,
            numeroSdc: solicitud.numeroSdc,
            items: solicitud.detalles
              .filter((d) => (d.cantidadEncargada ?? 0) > 0)
              .map((d) => ({
                insumo: d.insumo.nombre,
                cantidad: d.cantidadEncargada as number,
                unidad: d.insumo.unidadMedida.sigla,
                precioUnitario: d.precioUnitarioCotizado as number,
              })),
          }),
        );
      } catch {
        problemas.push(
          `No se pudo enviar el encargo a ${solicitud.proveedor.nombre}: comunicate con el proveedor.`,
        );
      }
    }
    return problemas;
  }

  /** Reparte cada insumo de la ronda entre las ofertas de quienes respondieron. */
  private adjudicarRonda(
    ronda: RondaCotizacion,
    promedios: Map<string, PromedioDeCalificaciones | null>,
  ): Map<string, number> {
    const adjudicado = new Map<string, number>();
    for (const insumo of this.insumosDe(ronda)) {
      const ofertas: Oferta[] = insumo.detalles
        .filter(
          ({ solicitud, detalle }) =>
            respondio(solicitud) && detalle.precioUnitarioCotizado !== null,
        )
        .map(({ solicitud, detalle }) => ({
          detalleId: detalle.id,
          precioUnitario: detalle.precioUnitarioCotizado as number,
          cantidadOfrecida: detalle.cantidadOfrecida ?? 0,
          calificacion: promedios.get(solicitud.proveedor.id)?.general ?? null,
          fechaRespuesta: solicitud.fechaRespuesta as Date,
        }));
      for (const [detalleId, cantidad] of adjudicar(
        insumo.cantidadSolicitada,
        ofertas,
      )) {
        adjudicado.set(detalleId, cantidad);
      }
    }
    return adjudicado;
  }

  private async avisarCierre(
    id: string,
    encargado: boolean,
    problemas: string[],
  ): Promise<void> {
    const ronda = await this.datos.buscarCompleta(id);
    if (!ronda) return;
    const lineas = this.insumosDe(ronda).map((insumo) => {
      const ganadores = insumo.detalles.filter(
        ({ detalle }) => (detalle.cantidadEncargada ?? 0) > 0,
      );
      if (ganadores.length === 0) return `${insumo.nombre}: nadie lo cotizó`;
      const partes = ganadores.map(
        ({ solicitud, detalle }) =>
          `${formatearCantidad({ cantidad: detalle.cantidadEncargada as number, unidad: insumo.unidad, insumo: insumo.nombre })} a ${solicitud.proveedor.nombre} (${formatearMonto(detalle.precioUnitarioCotizado as number)} c/u)`,
      );
      const cubierto = sumarCantidades(
        ganadores.map(({ detalle }) => detalle.cantidadEncargada as number),
      );
      const falta = restarCantidades(insumo.cantidadSolicitada, cubierto);
      return (
        `${insumo.nombre}: ${partes.join(' y ')}` +
        (falta > 0
          ? ` (faltan ${formatearCantidad({ cantidad: falta, unidad: insumo.unidad, insumo: insumo.nombre })})`
          : '')
      );
    });
    const administradores = await this.usuarios.listarAdministradoresActivos();
    for (const administrador of administradores) {
      try {
        await this.correo.enviar(
          plantillaRondaCerradaParaAdministrador({
            para: administrador.email,
            nombre: administrador.nombre,
            numeroRonda: ronda.numero,
            lineas,
            encargado,
            problemas,
            enlace: `${this.urlFrontend}/panel/cotizaciones/${ronda.id}`,
          }),
        );
      } catch {
        this.logger.warn(
          'No se pudo avisar a un administrador del cierre de una cotización.',
        );
      }
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Vistas
  // ---------------------------------------------------------------------------------------------

  private resumen(ronda: RondaCotizacion): Omit<RondaResumen, 'insumos'> {
    return {
      id: ronda.id,
      numero: ronda.numero,
      fechaCreacion: ronda.fechaCreacion,
      fechaCierre: ronda.fechaCierre,
      estado: ronda.estado,
      estadoEtiqueta: ETIQUETAS_RONDA[ronda.estado],
      proveedores: ronda.solicitudes.length,
      respondieron: ronda.solicitudes.filter(respondio).length,
    };
  }

  /** Los insumos de la ronda, cada uno con el detalle de cada solicitud que lo pide. */
  private insumosDe(ronda: RondaCotizacion) {
    const porInsumo = new Map<
      string,
      {
        insumoId: string;
        nombre: string;
        unidad: string;
        cantidadSolicitada: number;
        detalles: {
          solicitud: SolicitudCotizacion;
          detalle: SolicitudCotizacion['detalles'][number];
        }[];
      }
    >();
    for (const solicitud of ronda.solicitudes) {
      for (const detalle of solicitud.detalles) {
        const actual = porInsumo.get(detalle.insumo.id) ?? {
          insumoId: detalle.insumo.id,
          nombre: detalle.insumo.nombre,
          unidad: detalle.insumo.unidadMedida.sigla,
          cantidadSolicitada: detalle.cantidadSolicitada,
          detalles: [],
        };
        actual.detalles.push({ solicitud, detalle });
        porInsumo.set(detalle.insumo.id, actual);
      }
    }
    return [...porInsumo.values()].sort((a, b) =>
      a.nombre.localeCompare(b.nombre, 'es'),
    );
  }

  private compararInsumos(
    ronda: RondaCotizacion,
    promedios: Map<string, PromedioDeCalificaciones | null>,
  ): InsumoDeLaRonda[] {
    const abierta = ronda.estado === EstadoRondaCotizacion.Abierta;
    return this.insumosDe(ronda).map((insumo) => {
      const ofertas = insumo.detalles
        .map(({ solicitud, detalle }) => ({
          solicitudId: solicitud.id,
          proveedor: solicitud.proveedor.nombre,
          respondio: respondio(solicitud),
          precioUnitario: detalle.precioUnitarioCotizado,
          cantidadOfrecida: detalle.cantidadOfrecida,
          calificacion: promedios.get(solicitud.proveedor.id)?.general ?? null,
          cantidadEncargada: detalle.cantidadEncargada,
        }))
        .sort(
          (a, b) =>
            (a.precioUnitario ?? Infinity) - (b.precioUnitario ?? Infinity) ||
            a.proveedor.localeCompare(b.proveedor, 'es'),
        );
      const cubierto = sumarCantidades(
        ofertas.map((o) => o.cantidadEncargada ?? 0),
      );
      return {
        insumoId: insumo.insumoId,
        nombre: insumo.nombre,
        unidad: insumo.unidad,
        cantidadSolicitada: insumo.cantidadSolicitada,
        ofertas,
        faltante: abierta
          ? null
          : Math.max(0, restarCantidades(insumo.cantidadSolicitada, cubierto)),
      };
    });
  }

  private vistaDeSolicitud(
    solicitud: SolicitudCotizacion,
    ronda: RondaCotizacion,
    promedios: Map<string, PromedioDeCalificaciones | null>,
  ): SolicitudDeLaRonda {
    const encargados = solicitud.detalles.filter(
      (d) => (d.cantidadEncargada ?? 0) > 0,
    );
    return {
      id: solicitud.id,
      numeroSdc: solicitud.numeroSdc,
      proveedor: solicitud.proveedor.nombre,
      emailDestino: solicitud.emailDestino,
      estado: solicitud.estado,
      estadoEtiqueta: ETIQUETAS_ESTADO_SDC[solicitud.estado],
      fechaVencimiento: solicitud.fechaVencimiento,
      fechaRespuesta: solicitud.fechaRespuesta,
      fechaEncargo: solicitud.fechaEncargo,
      totalEncargado:
        encargados.length > 0
          ? sumarMontos(
              encargados.map((d) =>
                multiplicarMonto(
                  d.precioUnitarioCotizado as number,
                  d.cantidadEncargada as number,
                ),
              ),
            )
          : null,
      calificacion: solicitud.fechaCalificacion
        ? {
            despacho: solicitud.calificacionDespacho!,
            precio: solicitud.calificacionPrecio!,
            calidad: solicitud.calificacionCalidad!,
          }
        : null,
      promedioProveedor: promedios.get(solicitud.proveedor.id) ?? null,
      puedeReenviarEnlace:
        ronda.estado === EstadoRondaCotizacion.Abierta &&
        solicitud.estado !== EstadoSolicitudCotizacion.Vencida,
      puedeCalificar: solicitud.fechaEncargo !== null,
    };
  }

  /** El promedio de calificaciones de cada proveedor de la ronda. */
  private async promediosDe(
    ronda: RondaCotizacion,
  ): Promise<Map<string, PromedioDeCalificaciones | null>> {
    const ids = [...new Set(ronda.solicitudes.map((s) => s.proveedor.id))];
    const calificaciones = await this.datos.calificaciones(ids);
    return new Map(
      ids.map((id) => [
        id,
        promediarCalificaciones(
          calificaciones.filter((c) => c.proveedorId === id),
        ),
      ]),
    );
  }
}
