import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Insumo } from '../insumos/entities/insumo.entity';
import { DetalleSdc } from './entities/detalle-sdc.entity';
import type { Proveedor } from './entities/proveedor.entity';
import {
  EstadoSolicitudCotizacion,
  SolicitudCotizacion,
} from './entities/solicitud-cotizacion.entity';

export interface NuevaSolicitudCotizacion {
  proveedor: Proveedor;
  emailDestino: string;
  fechaEnvio: Date;
  items: { insumo: Insumo; cantidadSolicitada: number }[];
}

/** Acceso a los datos de las solicitudes de cotización. Las genera la automatización MI-02. */
@Injectable()
export class SolicitudesCotizacionService {
  constructor(
    @InjectRepository(SolicitudCotizacion)
    private readonly solicitudes: Repository<SolicitudCotizacion>,
  ) {}

  /**
   * Guarda la solicitud con sus ítems y le asigna su número. Nace como "error de envío": pasa a
   * "Enviada" recién cuando el correo sale, así nunca figura como enviada una que no salió.
   */
  crear(datos: NuevaSolicitudCotizacion): Promise<SolicitudCotizacion> {
    return this.solicitudes.save(
      this.solicitudes.create({
        proveedor: datos.proveedor,
        emailDestino: datos.emailDestino,
        fechaEnvio: datos.fechaEnvio,
        estado: EstadoSolicitudCotizacion.ErrorEnvio,
        fechaRespuesta: null,
        rutaPdf: null,
        detalles: datos.items.map(
          (item) =>
            ({
              insumo: item.insumo,
              cantidadSolicitada: item.cantidadSolicitada,
              precioCotizado: null,
            }) as DetalleSdc,
        ),
      }),
    );
  }

  async actualizar(
    id: string,
    cambios: Partial<Pick<SolicitudCotizacion, 'estado' | 'rutaPdf'>>,
  ): Promise<void> {
    await this.solicitudes.update(id, cambios);
  }
}
