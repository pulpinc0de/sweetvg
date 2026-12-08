import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { contextoDeAuditoria } from '../../../common/auditoria/contexto-auditoria';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import {
  fechaLocalISO,
  instanteLocal,
  sumarDias,
} from '../../../common/utils/fechas';
import {
  escaparBusqueda,
  registrosASaltear,
} from '../../../common/utils/paginacion';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import {
  type ConsultarAuditoriaDto,
  USUARIO_SISTEMA,
} from './dto/consultar-auditoria.dto';
import type {
  AccionAuditada,
  DetalleDeAccion,
  ListadoAuditoria,
  OpcionesAuditoria,
} from './dto/respuesta-auditoria.dto';
import { Auditoria } from './entities/auditoria.entity';
import {
  DetalleAuditoria,
  VALOR_PROTEGIDO,
} from './entities/detalle-auditoria.entity';
import {
  ETIQUETAS_TIPO_ACCION,
  NombreTipoAccion,
  TipoAccionAuditoria,
} from './entities/tipo-accion-auditoria.entity';

/** Días que muestra la auditoría si no se elige un período. */
const DIAS_POR_DEFECTO = 30;
const LIMITE_POR_DEFECTO = 50;
const SISTEMA = 'Sistema';

/** Cómo se le muestra a una persona cada concepto que registran los triggers. */
const ETIQUETAS_ENTIDAD: Record<string, string> = {
  Persona: 'Persona',
  Usuario: 'Usuario',
  Empleado: 'Empleado',
  Cliente: 'Cliente',
  Venta: 'Venta',
  Pago: 'Pago',
  CierreCaja: 'Cierre de caja',
  Pedido: 'Pedido',
  EstimacionCostoTorta: 'Estimación de costo de torta',
  // La tabla ya no existe, pero la auditoría es inmutable y conserva sus registros.
  SolicitudPedidoOnline: 'Solicitud de pedido online',
  OrdenDeProduccion: 'Orden de producción',
  CategoriaProducto: 'Categoría de producto',
  Producto: 'Producto',
  ModalidadProducto: 'Presentación de producto',
  ProduccionVidriera: 'Producción de vidriera',
  MermaVidriera: 'Merma de vidriera',
  Insumo: 'Insumo',
  LoteInsumo: 'Lote de insumo',
  MovimientoInsumo: 'Movimiento de insumo',
  Proveedor: 'Proveedor',
  SolicitudCotizacion: 'Solicitud de cotización',
  ConfiguracionSistema: 'Parámetros del sistema',
  PeriodoNoLaborable: 'Período no laborable',
  CampanaReactivacion: 'Campaña de reactivación',
  EjecucionCampana: 'Ejecución de la campaña',
  OpcionTorta: 'Sabor o relleno de torta',
};

const etiquetaDeEntidad = (entidad: string) =>
  ETIQUETAS_ENTIDAD[entidad] ?? entidad;

/** Un evento que registra la aplicación (los cambios de datos los registra la base). */
export interface EventoAuditable {
  tipo: NombreTipoAccion;
  /** El concepto o el reporte: "Usuario", "Reporte de ventas". */
  entidad: string;
  idRegistro?: string | null;
  /** Por defecto, el del pedido en curso. */
  usuarioId?: string | null;
  /** Por defecto, la del pedido en curso. */
  ip?: string | null;
}

/**
 * Auditoría (IRQ-14): registra los eventos que no cambian datos (sesiones, consultas de reportes) y
 * consulta todo lo registrado. Los registros son inmutables: no hay forma de modificarlos.
 */
@Injectable()
export class AuditoriaService {
  private readonly tiposPorNombre = new Map<NombreTipoAccion, string>();

  constructor(
    @InjectRepository(Auditoria)
    private readonly auditorias: Repository<Auditoria>,
    @InjectRepository(DetalleAuditoria)
    private readonly detalles: Repository<DetalleAuditoria>,
    @InjectRepository(TipoAccionAuditoria)
    private readonly tipos: Repository<TipoAccionAuditoria>,
    private readonly usuarios: UsuariosService,
  ) {}

  async registrarEvento(evento: EventoAuditable): Promise<void> {
    const contexto = contextoDeAuditoria();
    const usuarioId =
      evento.usuarioId === undefined
        ? (contexto?.usuarioId ?? null)
        : evento.usuarioId;
    await this.auditorias.insert({
      fechaHora: new Date(),
      entidadAfectada: evento.entidad.slice(0, 60),
      idRegistroAfectado: evento.idRegistro ?? null,
      direccionIP: evento.ip === undefined ? (contexto?.ip ?? null) : evento.ip,
      usuario: usuarioId ? { id: usuarioId } : null,
      tipoAccion: { id: await this.idDeTipo(evento.tipo) },
    });
  }

  async consultar(filtros: ConsultarAuditoriaDto): Promise<ListadoAuditoria> {
    const hoy = fechaLocalISO();
    const desde = filtros.desde ?? sumarDias(hoy, 1 - DIAS_POR_DEFECTO);
    const hasta = filtros.hasta ?? hoy;
    if (desde > hasta) {
      throw new ErrorDeCampo(
        'hasta',
        'La fecha hasta no puede ser anterior a la fecha desde.',
      );
    }
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? LIMITE_POR_DEFECTO;

    const consulta = this.auditorias
      .createQueryBuilder('auditoria')
      .innerJoinAndSelect('auditoria.tipoAccion', 'tipo')
      .leftJoin('auditoria.usuario', 'usuario')
      .addSelect('usuario.id')
      .where('auditoria.fechaHora >= :inicio', {
        inicio: instanteLocal(desde, '00:00'),
      })
      .andWhere('auditoria.fechaHora < :fin', {
        fin: instanteLocal(sumarDias(hasta, 1), '00:00'),
      });
    if (filtros.usuarioId === USUARIO_SISTEMA) {
      consulta.andWhere('usuario.id IS NULL');
    } else if (filtros.usuarioId) {
      consulta.andWhere('usuario.id = :usuarioId', {
        usuarioId: filtros.usuarioId,
      });
    }
    if (filtros.tipo) {
      consulta.andWhere('tipo.nombre = :tipo', { tipo: filtros.tipo });
    }
    if (filtros.entidad) {
      consulta.andWhere('auditoria.entidadAfectada = :entidad', {
        entidad: filtros.entidad,
      });
    }
    if (filtros.registro) {
      consulta.andWhere('auditoria.idRegistroAfectado ILIKE :registro', {
        registro: `${escaparBusqueda(filtros.registro)}%`,
      });
    }
    const [filas, total] = await consulta
      .orderBy('auditoria.fechaHora', 'DESC')
      .addOrderBy('auditoria.id', 'DESC')
      .skip(registrosASaltear(pagina, limite))
      .take(limite)
      .getManyAndCount();

    const nombres = await this.usuarios.nombresDeUsuarios([
      ...new Set(filas.flatMap((f) => (f.usuario ? [f.usuario.id] : []))),
    ]);
    const campos = await this.camposPorAccion(filas.map((f) => f.id));
    return {
      filtros: { desde, hasta },
      items: filas.map((f) =>
        aAccion(Object.assign(f, { campos: campos.get(f.id) ?? 0 }), nombres),
      ),
      total,
      pagina,
      limite,
    };
  }

  async detalle(id: string): Promise<DetalleDeAccion> {
    const auditoria = await this.auditorias.findOne({
      where: { id },
      relations: { tipoAccion: true, usuario: true },
    });
    if (!auditoria) {
      throw new ErrorDeNegocio(
        'No encontramos esa acción.',
        404,
        'NO_ENCONTRADO',
      );
    }
    const campos = await this.detalles.find({
      where: { auditoria: { id } },
      order: { campoModificado: 'ASC' },
    });
    const nombres = await this.usuarios.nombresDeUsuarios(
      auditoria.usuario ? [auditoria.usuario.id] : [],
    );
    return {
      ...aAccion(Object.assign(auditoria, { campos: campos.length }), nombres),
      direccionIP: auditoria.direccionIP,
      detalle: campos.map((c) => {
        const protegido =
          c.valorAnterior === VALOR_PROTEGIDO ||
          c.valorNuevo === VALOR_PROTEGIDO;
        return {
          campo: c.campoModificado,
          valorAnterior: protegido ? null : c.valorAnterior,
          valorNuevo: protegido ? null : c.valorNuevo,
          protegido,
        };
      }),
    };
  }

  /** Para los filtros: los tipos, y las entidades y los usuarios que figuran en la auditoría. */
  async opciones(): Promise<OpcionesAuditoria> {
    const [entidades, usuarios] = await Promise.all([
      this.auditorias
        .createQueryBuilder('auditoria')
        .select('DISTINCT auditoria.entidadAfectada', 'entidad')
        .orderBy('entidad', 'ASC')
        .getRawMany<{ entidad: string }>(),
      this.auditorias
        .createQueryBuilder('auditoria')
        .select('DISTINCT auditoria.usuarioId', 'usuarioId')
        .where('auditoria.usuarioId IS NOT NULL')
        .getRawMany<{ usuarioId: string }>(),
    ]);
    const nombres = await this.usuarios.nombresDeUsuarios(
      usuarios.map((u) => u.usuarioId),
    );
    return {
      tipos: Object.values(NombreTipoAccion).map((valor) => ({
        valor,
        etiqueta: ETIQUETAS_TIPO_ACCION[valor],
      })),
      entidades: entidades
        .map((e) => ({
          valor: e.entidad,
          etiqueta: etiquetaDeEntidad(e.entidad),
        }))
        .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'es')),
      usuarios: [
        { valor: USUARIO_SISTEMA, etiqueta: SISTEMA },
        ...[...nombres.entries()]
          .map(([valor, etiqueta]) => ({ valor, etiqueta }))
          .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'es')),
      ],
    };
  }

  /** Cuántos campos cambiaron en cada acción dada. */
  private async camposPorAccion(ids: string[]): Promise<Map<string, number>> {
    if (ids.length === 0) return new Map();
    const filas = await this.detalles
      .createQueryBuilder('detalle')
      .select('detalle.auditoriaId', 'auditoriaId')
      .addSelect('COUNT(*)', 'campos')
      .where('detalle.auditoriaId IN (:...ids)', { ids })
      .groupBy('detalle.auditoriaId')
      .getRawMany<{ auditoriaId: string; campos: string }>();
    return new Map(filas.map((f) => [f.auditoriaId, Number(f.campos)]));
  }

  private async idDeTipo(nombre: NombreTipoAccion): Promise<string> {
    const guardado = this.tiposPorNombre.get(nombre);
    if (guardado) return guardado;
    const tipo = await this.tipos.findOneByOrFail({ nombre });
    this.tiposPorNombre.set(nombre, tipo.id);
    return tipo.id;
  }
}

function aAccion(
  auditoria: Auditoria & { campos: number },
  nombres: Map<string, string>,
): AccionAuditada {
  return {
    id: auditoria.id,
    fechaHora: auditoria.fechaHora.toISOString(),
    usuario: auditoria.usuario
      ? (nombres.get(auditoria.usuario.id) ?? 'Usuario eliminado')
      : SISTEMA,
    tipo: auditoria.tipoAccion.nombre,
    tipoEtiqueta: ETIQUETAS_TIPO_ACCION[auditoria.tipoAccion.nombre],
    entidad: auditoria.entidadAfectada,
    entidadEtiqueta: etiquetaDeEntidad(auditoria.entidadAfectada),
    registro: auditoria.idRegistroAfectado,
    campos: auditoria.campos,
  };
}
