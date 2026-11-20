import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, IsNull, Not, Repository } from 'typeorm';
import { DetalleSdc } from './entities/detalle-sdc.entity';
import {
  EstadoRondaCotizacion,
  RondaCotizacion,
} from './entities/ronda-cotizacion.entity';
import {
  EstadoSolicitudCotizacion,
  type NivelCalificacion,
  SolicitudCotizacion,
} from './entities/solicitud-cotizacion.entity';

/** Lo que el proveedor contesta por cada insumo: precio y cantidad, o null si no lo tiene. */
export interface RespuestaDeDetalle {
  detalleId: string;
  precioUnitarioCotizado: number | null;
  cantidadOfrecida: number;
}

/** Las calificaciones de los encargos de un proveedor. */
export interface CalificacionGuardada {
  proveedorId: string;
  despacho: NivelCalificacion;
  precio: NivelCalificacion;
  calidad: NivelCalificacion;
}

/**
 * Acceso a los datos de las rondas de cotización: crearlas, leerlas con sus solicitudes, guardar
 * las respuestas de los proveedores, lo que se encarga y las calificaciones.
 */
@Injectable()
export class RondasCotizacionDatosService {
  constructor(
    @InjectRepository(RondaCotizacion)
    private readonly rondas: Repository<RondaCotizacion>,
    @InjectRepository(SolicitudCotizacion)
    private readonly solicitudes: Repository<SolicitudCotizacion>,
  ) {}

  crearRonda(fechaCreacion: Date): Promise<RondaCotizacion> {
    return this.rondas.save(
      this.rondas.create({
        fechaCreacion,
        fechaCierre: null,
        estado: EstadoRondaCotizacion.Abierta,
      }),
    );
  }

  /** La ronda con sus solicitudes, cada una con su proveedor y sus insumos. */
  buscarCompleta(
    id: string,
    manager: EntityManager = this.rondas.manager,
  ): Promise<RondaCotizacion | null> {
    return manager.getRepository(RondaCotizacion).findOne({
      where: { id },
      relations: {
        solicitudes: {
          proveedor: true,
          detalles: { insumo: { unidadMedida: true } },
        },
      },
      order: {
        solicitudes: {
          numeroSdc: 'ASC',
          detalles: { insumo: { nombre: 'ASC' } },
        },
      },
    });
  }

  /** Bloquea la ronda hasta que termine la transacción: así no se cierra ni se encarga dos veces. */
  async bloquear(manager: EntityManager, id: string): Promise<void> {
    await manager
      .getRepository(RondaCotizacion)
      .createQueryBuilder('ronda')
      .setLock('pessimistic_write')
      .where('ronda.id = :id', { id })
      .getOne();
  }

  /** Las rondas, de la más nueva a la más vieja, con sus solicitudes. */
  async listar(
    pagina: number,
    limite: number,
  ): Promise<{ filas: RondaCotizacion[]; total: number }> {
    const [ids, total] = await this.rondas.findAndCount({
      select: { id: true },
      order: { numero: 'DESC' },
      skip: (pagina - 1) * limite,
      take: limite,
    });
    if (ids.length === 0) return { filas: [], total };
    const filas = await this.rondas.find({
      where: { id: In(ids.map((r) => r.id)) },
      relations: {
        solicitudes: { proveedor: true, detalles: { insumo: true } },
      },
      order: { numero: 'DESC' },
    });
    return { filas, total };
  }

  /** Las rondas abiertas cuyo plazo para responder ya pasó para todos sus proveedores. */
  async abiertasVencidas(ahora: Date): Promise<string[]> {
    const filas = await this.rondas
      .createQueryBuilder('ronda')
      .innerJoin('ronda.solicitudes', 'solicitud')
      .select('ronda.id', 'id')
      .where('ronda.estado = :abierta', {
        abierta: EstadoRondaCotizacion.Abierta,
      })
      .groupBy('ronda.id')
      .having('MAX(solicitud.fechaVencimiento) <= :ahora', { ahora })
      .getRawMany<{ id: string }>();
    return filas.map((f) => f.id);
  }

  /** La solicitud que corresponde a un enlace (ya cifrado), con su ronda, su proveedor y sus insumos. */
  buscarPorToken(tokenCifrado: string): Promise<SolicitudCotizacion | null> {
    return this.solicitudes.findOne({
      where: { tokenAcceso: tokenCifrado },
      relations: {
        ronda: true,
        proveedor: true,
        detalles: { insumo: { unidadMedida: true } },
      },
      order: { detalles: { insumo: { nombre: 'ASC' } } },
    });
  }

  /** Una solicitud con su ronda y su proveedor. */
  buscarSolicitud(id: string): Promise<SolicitudCotizacion | null> {
    return this.solicitudes.findOne({
      where: { id },
      relations: {
        ronda: true,
        proveedor: true,
        detalles: { insumo: { unidadMedida: true } },
      },
    });
  }

  /** Guarda lo que cotizó el proveedor (reemplaza una respuesta anterior). */
  async guardarRespuesta(
    manager: EntityManager,
    solicitudId: string,
    respuestas: RespuestaDeDetalle[],
    fecha: Date,
  ): Promise<void> {
    for (const r of respuestas) {
      await manager.getRepository(DetalleSdc).update(r.detalleId, {
        precioUnitarioCotizado: r.precioUnitarioCotizado,
        cantidadOfrecida: r.cantidadOfrecida,
      });
    }
    await manager.getRepository(SolicitudCotizacion).update(solicitudId, {
      estado: EstadoSolicitudCotizacion.Respondida,
      fechaRespuesta: fecha,
    });
  }

  /** Al cerrar: las solicitudes que no se respondieron quedan vencidas. */
  async marcarVencidasSinRespuesta(
    manager: EntityManager,
    rondaId: string,
  ): Promise<void> {
    await manager.getRepository(SolicitudCotizacion).update(
      {
        ronda: { id: rondaId },
        estado: In([
          EstadoSolicitudCotizacion.Enviada,
          EstadoSolicitudCotizacion.ErrorEnvio,
        ]),
      },
      { estado: EstadoSolicitudCotizacion.Vencida },
    );
  }

  /** Lo que se le adjudicó a cada detalle (los demás quedan en null). */
  async guardarAdjudicacion(
    manager: EntityManager,
    adjudicado: Map<string, number>,
  ): Promise<void> {
    for (const [detalleId, cantidad] of adjudicado) {
      await manager
        .getRepository(DetalleSdc)
        .update(detalleId, { cantidadEncargada: cantidad });
    }
  }

  async cambiarEstadoRonda(
    manager: EntityManager,
    id: string,
    estado: EstadoRondaCotizacion,
    fechaCierre?: Date,
  ): Promise<void> {
    await manager
      .getRepository(RondaCotizacion)
      .update(id, { estado, ...(fechaCierre ? { fechaCierre } : {}) });
  }

  async marcarEncargo(
    manager: EntityManager,
    solicitudId: string,
    fecha: Date,
  ): Promise<void> {
    await manager
      .getRepository(SolicitudCotizacion)
      .update(solicitudId, { fechaEncargo: fecha });
  }

  /** Un enlace nuevo para la solicitud: el anterior deja de servir. */
  async renovarEnlace(
    id: string,
    tokenCifrado: string,
    fechaVencimiento: Date,
  ): Promise<void> {
    await this.solicitudes.update(id, {
      tokenAcceso: tokenCifrado,
      fechaVencimiento,
    });
  }

  async actualizarEstado(
    id: string,
    estado: EstadoSolicitudCotizacion,
  ): Promise<void> {
    await this.solicitudes.update(id, { estado });
  }

  async calificar(
    id: string,
    calificacion: Omit<CalificacionGuardada, 'proveedorId'>,
    fecha: Date,
  ): Promise<void> {
    await this.solicitudes.update(id, {
      calificacionDespacho: calificacion.despacho,
      calificacionPrecio: calificacion.precio,
      calificacionCalidad: calificacion.calidad,
      fechaCalificacion: fecha,
    });
  }

  /** Las calificaciones de los encargos de los proveedores dados (de todos, si no se indican). */
  async calificaciones(
    proveedorIds?: string[],
  ): Promise<CalificacionGuardada[]> {
    const filas = await this.solicitudes.find({
      where: {
        fechaCalificacion: Not(IsNull()),
        ...(proveedorIds ? { proveedor: { id: In(proveedorIds) } } : {}),
      },
      relations: { proveedor: true },
    });
    return filas.map((s) => ({
      proveedorId: s.proveedor.id,
      despacho: s.calificacionDespacho as NivelCalificacion,
      precio: s.calificacionPrecio as NivelCalificacion,
      calidad: s.calificacionCalidad as NivelCalificacion,
    }));
  }
}
