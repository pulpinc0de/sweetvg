import { randomBytes } from 'node:crypto';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  fechaLocalISO,
  formatearFechaHora,
} from '../../../../common/utils/fechas';
import { hashearToken } from '../../../../common/utils/hash-token';
import type { Configuracion } from '../../../../config/configuracion';
import { AlmacenamientoService } from '../../../../integraciones/almacenamiento/almacenamiento.service';
import { CorreoService } from '../../../../integraciones/correo/correo.service';
import {
  type CotizacionPedida,
  formatearCantidad,
  type ItemCotizacion,
  plantillaCotizacionesParaAdministrador,
  plantillaSolicitudCotizacion,
} from '../../../../integraciones/correo/plantillas/solicitud-cotizacion.plantilla';
import { PdfService } from '../../../../integraciones/pdf/pdf.service';
import { AvisosDeStockBajo } from '../../../inventario-catalogo/insumos/avisos-stock-bajo';
import { InsumosService } from '../../../inventario-catalogo/insumos/insumos.service';
import { LotesService } from '../../../inventario-catalogo/insumos/lotes.service';
import type { Proveedor } from '../../../inventario-catalogo/proveedores/entities/proveedor.entity';
import type { RondaCotizacion } from '../../../inventario-catalogo/proveedores/entities/ronda-cotizacion.entity';
import {
  EstadoSolicitudCotizacion,
  type SolicitudCotizacion,
} from '../../../inventario-catalogo/proveedores/entities/solicitud-cotizacion.entity';
import { RondasCotizacionDatosService } from '../../../inventario-catalogo/proveedores/rondas-cotizacion-datos.service';
import { SolicitudesCotizacionService } from '../../../inventario-catalogo/proveedores/solicitudes-cotizacion.service';
import { UsuariosService } from '../../../seguridad-acceso/empleados/usuarios.service';
import { ConfiguracionService } from '../../configuracion/configuracion.service';
import {
  armarReposicion,
  type PedidoAProveedor,
} from './cotizaciones.calculos';

export const AVISO_DESACTIVADA =
  'La cotización automática está desactivada: no se le pidió precio al proveedor.';

/** Un enlace nuevo para el proveedor: el original (va en el correo) y su versión cifrada (se guarda). */
export function nuevoEnlace(): { token: string; cifrado: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, cifrado: hashearToken(token) };
}

/**
 * MI-02, solicitudes de cotización automáticas. Cuando uno o más insumos cruzan su stock mínimo
 * hacia abajo, calcula cuánto reponer y arma una ronda: una solicitud por cada proveedor activo de
 * esos insumos, con su PDF y un enlace para que cargue precios y cantidades. Al cerrarse la ronda
 * se comparan (ver RondasCotizacionService).
 */
@Injectable()
export class CotizacionesAutomaticasService implements OnModuleInit {
  private readonly logger = new Logger(CotizacionesAutomaticasService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly avisosDeStockBajo: AvisosDeStockBajo,
    private readonly insumos: InsumosService,
    private readonly lotes: LotesService,
    private readonly solicitudes: SolicitudesCotizacionService,
    private readonly rondas: RondasCotizacionDatosService,
    private readonly configuracion: ConfiguracionService,
    private readonly pdf: PdfService,
    private readonly correo: CorreoService,
    private readonly almacenamiento: AlmacenamientoService,
    private readonly usuarios: UsuariosService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  onModuleInit(): void {
    this.avisosDeStockBajo.suscribir((ids) => this.pedirCotizaciones(ids));
  }

  /** Devuelve los avisos para mostrar a quien registró el movimiento que disparó el pedido. */
  async pedirCotizaciones(insumoIds: string[]): Promise<string[]> {
    const config = await this.configuracion.obtener();
    if (!config.cotizacionAutomaticaActiva) return [AVISO_DESACTIVADA];

    const [insumos, stock] = await Promise.all([
      this.insumos.listarConProveedor(insumoIds),
      this.lotes.stockPorInsumo(insumoIds, fechaLocalISO()),
    ]);
    const { pedidos, sinPedir } = armarReposicion(insumos, stock);

    const avisos = sinPedir.map(
      (motivo) => `No se pudo pedir cotización de ${motivo}.`,
    );
    const pedidas: CotizacionPedida[] = [];
    if (pedidos.length > 0) {
      const ahora = new Date();
      const ronda = await this.rondas.crearRonda(ahora);
      const vence = new Date(
        ahora.getTime() + config.horasValidezCotizacion * 3_600_000,
      );
      for (const pedido of pedidos) {
        const pedida = await this.enviarSolicitud(pedido, ronda, vence);
        pedidas.push(pedida);
        avisos.push(
          pedida.enviada
            ? `Se pidió cotización a ${pedida.proveedor} (solicitud N° ${pedida.numeroSdc}): ` +
                `${pedida.items.map((i) => `${i.insumo} ${formatearCantidad(i)}`).join(', ')}.`
            : `La solicitud de cotización N° ${pedida.numeroSdc} a ${pedida.proveedor} quedó ` +
                'registrada, pero no se pudo enviar el correo. Reenviale el enlace desde Cotizaciones.',
        );
      }
    }
    await this.avisarAdministradores(pedidas, sinPedir);
    return avisos;
  }

  /**
   * Guarda la solicitud, arma su PDF, lo guarda en el almacenamiento y lo envía al proveedor con su
   * enlace. Si el PDF no se puede guardar, igual se envía; si el correo falla, queda como error de envío.
   */
  private async enviarSolicitud(
    pedido: PedidoAProveedor,
    ronda: RondaCotizacion,
    vence: Date,
  ): Promise<CotizacionPedida> {
    const { proveedor } = pedido;
    const ahora = new Date();
    const enlace = nuevoEnlace();
    const solicitud = await this.solicitudes.crear({
      proveedor,
      emailDestino: proveedor.email,
      fechaEnvio: ahora,
      items: pedido.items.map((item) => ({
        insumo: item.insumo,
        cantidadSolicitada: item.cantidad,
      })),
      ronda,
      tokenCifrado: enlace.cifrado,
      fechaVencimiento: vence,
    });
    const items: ItemCotizacion[] = pedido.items.map((item) => ({
      insumo: item.insumo.nombre,
      cantidad: item.cantidad,
      unidad: item.insumo.unidadMedida.sigla,
    }));
    const archivo = await this.pdf.solicitudCotizacion({
      numeroSdc: solicitud.numeroSdc,
      fechaHora: formatearFechaHora(ahora),
      proveedor: { nombre: proveedor.nombre, contacto: proveedor.contacto },
      items,
    });

    let rutaPdf: string | null =
      `cotizaciones/solicitud-${solicitud.numeroSdc}.pdf`;
    try {
      await this.almacenamiento.guardar(rutaPdf, archivo, 'application/pdf');
    } catch {
      this.logger.warn(
        `No se pudo guardar el PDF de la solicitud de cotización N° ${solicitud.numeroSdc}.`,
      );
      rutaPdf = null;
    }

    const enviada = await this.enviarCorreo(
      proveedor,
      solicitud.numeroSdc,
      items,
      enlace.token,
      vence,
      archivo,
    );
    await this.solicitudes.actualizar(solicitud.id, {
      estado: enviada
        ? EstadoSolicitudCotizacion.Enviada
        : EstadoSolicitudCotizacion.ErrorEnvio,
      rutaPdf,
    });
    return {
      numeroSdc: solicitud.numeroSdc,
      proveedor: proveedor.nombre,
      enviada,
      items,
    };
  }

  /**
   * Le manda al proveedor un enlace nuevo para responder (el anterior deja de servir), con el
   * mismo pedido. Devuelve si el correo salió.
   */
  async reenviarEnlace(
    solicitud: SolicitudCotizacion,
    vence: Date,
  ): Promise<boolean> {
    const enlace = nuevoEnlace();
    await this.rondas.renovarEnlace(solicitud.id, enlace.cifrado, vence);
    const items: ItemCotizacion[] = solicitud.detalles.map((d) => ({
      insumo: d.insumo.nombre,
      cantidad: d.cantidadSolicitada,
      unidad: d.insumo.unidadMedida.sigla,
    }));
    const enviada = await this.enviarCorreo(
      solicitud.proveedor,
      solicitud.numeroSdc,
      items,
      enlace.token,
      vence,
      null,
    );
    // Una que ya respondió sigue respondida: solo puede corregir con el enlace nuevo.
    if (solicitud.estado !== EstadoSolicitudCotizacion.Respondida) {
      await this.rondas.actualizarEstado(
        solicitud.id,
        enviada
          ? EstadoSolicitudCotizacion.Enviada
          : EstadoSolicitudCotizacion.ErrorEnvio,
      );
    }
    return enviada;
  }

  private async enviarCorreo(
    proveedor: Proveedor,
    numeroSdc: number,
    items: ItemCotizacion[],
    token: string,
    vence: Date,
    pdf: Buffer | null,
  ): Promise<boolean> {
    try {
      await this.correo.enviar({
        ...plantillaSolicitudCotizacion({
          para: proveedor.email,
          contacto: proveedor.contacto,
          numeroSdc,
          items,
          enlace: `${this.urlFrontend}/cotizacion/${token}`,
          vence: `${formatearFechaHora(vence)} hs`,
        }),
        ...(pdf
          ? {
              adjuntos: [
                {
                  nombre: `solicitud-cotizacion-${numeroSdc}.pdf`,
                  tipoContenido: 'application/pdf',
                  contenido: pdf,
                },
              ],
            }
          : {}),
      });
      return true;
    } catch {
      return false;
    }
  }

  /** Correo breve a cada administrador activo. Si alguno falla, se anota y se sigue. */
  private async avisarAdministradores(
    cotizaciones: CotizacionPedida[],
    sinPedir: string[],
  ): Promise<void> {
    if (cotizaciones.length === 0 && sinPedir.length === 0) return;
    const administradores = await this.usuarios.listarAdministradoresActivos();
    for (const administrador of administradores) {
      try {
        await this.correo.enviar(
          plantillaCotizacionesParaAdministrador({
            para: administrador.email,
            nombre: administrador.nombre,
            cotizaciones,
            sinPedir,
          }),
        );
      } catch {
        this.logger.warn(
          'No se pudo avisar a un administrador de las cotizaciones pedidas.',
        );
      }
    }
  }
}
