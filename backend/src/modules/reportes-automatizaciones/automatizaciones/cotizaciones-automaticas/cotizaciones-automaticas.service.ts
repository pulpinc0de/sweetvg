import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import {
  fechaLocalISO,
  formatearFechaHora,
} from '../../../../common/utils/fechas';
import { AlmacenamientoService } from '../../../../integraciones/almacenamiento/almacenamiento.service';
import { CorreoService } from '../../../../integraciones/correo/correo.service';
import { DIRECCION_DEL_LOCAL } from '../../../../integraciones/correo/plantillas/compra-confirmada.plantilla';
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
import { EstadoSolicitudCotizacion } from '../../../inventario-catalogo/proveedores/entities/solicitud-cotizacion.entity';
import { SolicitudesCotizacionService } from '../../../inventario-catalogo/proveedores/solicitudes-cotizacion.service';
import { UsuariosService } from '../../../seguridad-acceso/empleados/usuarios.service';
import { ConfiguracionService } from '../../configuracion/configuracion.service';
import {
  armarReposicion,
  type PedidoAProveedor,
} from './cotizaciones.calculos';

export const AVISO_DESACTIVADA =
  'La cotización automática está desactivada: no se le pidió precio al proveedor.';

/**
 * MI-02, solicitudes de cotización automáticas. Cuando uno o más insumos cruzan su stock mínimo
 * hacia abajo, calcula cuánto reponer, agrupa por proveedor principal, genera un PDF por
 * proveedor, se lo envía por correo y avisa a los administradores.
 */
@Injectable()
export class CotizacionesAutomaticasService implements OnModuleInit {
  private readonly logger = new Logger(CotizacionesAutomaticasService.name);

  constructor(
    private readonly avisosDeStockBajo: AvisosDeStockBajo,
    private readonly insumos: InsumosService,
    private readonly lotes: LotesService,
    private readonly solicitudes: SolicitudesCotizacionService,
    private readonly configuracion: ConfiguracionService,
    private readonly pdf: PdfService,
    private readonly correo: CorreoService,
    private readonly almacenamiento: AlmacenamientoService,
    private readonly usuarios: UsuariosService,
  ) {}

  onModuleInit(): void {
    this.avisosDeStockBajo.suscribir((ids) => this.pedirCotizaciones(ids));
  }

  /** Devuelve los avisos para mostrar a quien registró el movimiento que disparó el pedido. */
  async pedirCotizaciones(insumoIds: string[]): Promise<string[]> {
    const { cotizacionAutomaticaActiva } = await this.configuracion.obtener();
    if (!cotizacionAutomaticaActiva) return [AVISO_DESACTIVADA];

    const [insumos, stock] = await Promise.all([
      this.insumos.listarConProveedor(insumoIds),
      this.lotes.stockPorInsumo(insumoIds, fechaLocalISO()),
    ]);
    const { pedidos, sinPedir } = armarReposicion(insumos, stock);

    const avisos = sinPedir.map(
      (motivo) => `No se pudo pedir cotización de ${motivo}.`,
    );
    const pedidas: CotizacionPedida[] = [];
    for (const pedido of pedidos) {
      const pedida = await this.enviarSolicitud(pedido);
      pedidas.push(pedida);
      avisos.push(
        pedida.enviada
          ? `Se pidió cotización a ${pedida.proveedor} (solicitud N° ${pedida.numeroSdc}): ` +
              `${pedida.items.map((i) => `${i.insumo} ${formatearCantidad(i)}`).join(', ')}.`
          : `La solicitud de cotización N° ${pedida.numeroSdc} a ${pedida.proveedor} quedó ` +
              'registrada, pero no se pudo enviar el correo. Comunicate con el proveedor.',
      );
    }
    await this.avisarAdministradores(pedidas, sinPedir);
    return avisos;
  }

  /**
   * Guarda la solicitud, arma su PDF, lo guarda en el almacenamiento y lo envía al proveedor. Si
   * el PDF no se puede guardar, igual se envía; si el correo falla, queda como error de envío.
   */
  private async enviarSolicitud(
    pedido: PedidoAProveedor,
  ): Promise<CotizacionPedida> {
    const { proveedor } = pedido;
    const ahora = new Date();
    const solicitud = await this.solicitudes.crear({
      proveedor,
      emailDestino: proveedor.email,
      fechaEnvio: ahora,
      items: pedido.items.map((item) => ({
        insumo: item.insumo,
        cantidadSolicitada: item.cantidad,
      })),
    });
    const items: ItemCotizacion[] = pedido.items.map((item) => ({
      insumo: item.insumo.nombre,
      cantidad: item.cantidad,
      unidad: item.insumo.unidadMedida.sigla,
    }));
    const archivo = await this.pdf.solicitudCotizacion({
      numeroSdc: solicitud.numeroSdc,
      fechaHora: formatearFechaHora(ahora),
      direccionDelNegocio: DIRECCION_DEL_LOCAL,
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

    let enviada = true;
    try {
      await this.correo.enviar({
        ...plantillaSolicitudCotizacion({
          para: proveedor.email,
          contacto: proveedor.contacto,
          numeroSdc: solicitud.numeroSdc,
          items,
        }),
        adjuntos: [
          {
            nombre: `solicitud-cotizacion-${solicitud.numeroSdc}.pdf`,
            tipoContenido: 'application/pdf',
            contenido: archivo,
          },
        ],
      });
    } catch {
      enviada = false;
    }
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
