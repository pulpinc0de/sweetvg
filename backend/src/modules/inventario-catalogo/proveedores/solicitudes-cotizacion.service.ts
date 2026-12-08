import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Insumo } from '../insumos/entities/insumo.entity';
import { DetalleSdc } from './entities/detalle-sdc.entity';
import type { Proveedor } from './entities/proveedor.entity';
import type { RondaCotizacion } from './entities/ronda-cotizacion.entity';
import {
  EstadoSolicitudCotizacion,
  SolicitudCotizacion,
} from './entities/solicitud-cotizacion.entity';

export interface NuevaSolicitudCotizacion {
  proveedor: Proveedor;
  emailDestino: string;
  fechaEnvio: Date;
  items: { insumo: Insumo; cantidadSolicitada: number }[];
  /** La ronda con la que se comparan los precios. */
  ronda: RondaCotizacion;
  /** El enlace con el que responde el proveedor, ya cifrado. */
  tokenCifrado: string;
  fechaVencimiento: Date;
}

export interface FiltrosSolicitudesCotizacion {
  proveedorId?: string;
  /** Instantes: desde el comienzo del primer día hasta el final del último. */
  desde?: Date;
  hasta?: Date;
  estado?: EstadoSolicitudCotizacion;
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
        rutaPdf: null,
        ronda: datos.ronda,
        tokenAcceso: datos.tokenCifrado,
        fechaVencimiento: datos.fechaVencimiento,
        detalles: datos.items.map(
          (item) =>
            ({
              insumo: item.insumo,
              cantidadSolicitada: item.cantidadSolicitada,
            }) as DetalleSdc,
        ),
      }),
    );
  }

  /**
   * Para el historial del reporte: las solicitudes que cumplen los filtros, con su proveedor y sus
   * insumos, de la más nueva a la más vieja.
   */
  listar(
    filtros: FiltrosSolicitudesCotizacion,
  ): Promise<SolicitudCotizacion[]> {
    const consulta = this.solicitudes
      .createQueryBuilder('solicitud')
      .innerJoinAndSelect('solicitud.proveedor', 'proveedor')
      .innerJoinAndSelect('solicitud.detalles', 'detalle')
      .innerJoinAndSelect('detalle.insumo', 'insumo')
      .innerJoinAndSelect('insumo.unidadMedida', 'unidad');
    if (filtros.proveedorId) {
      consulta.andWhere('proveedor.id = :proveedorId', {
        proveedorId: filtros.proveedorId,
      });
    }
    if (filtros.desde) {
      consulta.andWhere('solicitud.fechaEnvio >= :desde', {
        desde: filtros.desde,
      });
    }
    if (filtros.hasta) {
      consulta.andWhere('solicitud.fechaEnvio <= :hasta', {
        hasta: filtros.hasta,
      });
    }
    if (filtros.estado) {
      consulta.andWhere('solicitud.estado = :estado', {
        estado: filtros.estado,
      });
    }
    return consulta
      .orderBy('solicitud.fechaEnvio', 'DESC')
      .addOrderBy('solicitud.numeroSdc', 'DESC')
      .addOrderBy('insumo.nombre', 'ASC')
      .getMany();
  }

  /** Si el sistema generó alguna vez una solicitud de cotización. */
  async hayAlguna(): Promise<boolean> {
    return (await this.solicitudes.count({ take: 1 })) > 0;
  }

  /** Una solicitud con su proveedor y sus insumos (con la unidad de cada uno). */
  buscarCompleta(id: string): Promise<SolicitudCotizacion | null> {
    return this.solicitudes.findOne({
      where: { id },
      relations: {
        proveedor: true,
        detalles: { insumo: { unidadMedida: true } },
      },
      order: { detalles: { insumo: { nombre: 'ASC' } } },
    });
  }

  async actualizar(
    id: string,
    cambios: Partial<Pick<SolicitudCotizacion, 'estado' | 'rutaPdf'>>,
  ): Promise<void> {
    await this.solicitudes.update(id, cambios);
  }
}
