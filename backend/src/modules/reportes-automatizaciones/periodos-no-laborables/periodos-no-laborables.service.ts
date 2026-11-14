import { Injectable } from '@nestjs/common';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { fechaLocalISO, sumarDias } from '../../../common/utils/fechas';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import { ETIQUETAS_ESTADO_PEDIDO } from '../../pedidos-produccion/pedidos/pedidos.opciones';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { ETIQUETAS_TIPO_PEDIDO } from '../../pedidos-produccion/solicitudes-negocio/solicitudes.opciones';
import { ConfiguracionService } from '../configuracion/configuracion.service';
import type { PeriodoNoLaborable } from '../configuracion/entities/periodo-no-laborable.entity';
import type { RegistrarPeriodoNoLaborableDto } from './dto/registrar-periodo-no-laborable.dto';
import type {
  PedidoAfectado,
  PeriodoCerrado,
  PeriodoNoLaborableVista,
  PeriodoRegistrado,
} from './dto/respuesta-periodo-no-laborable.dto';

/**
 * Con cuántos días de anticipación la tienda avisa que el local no va a estar disponible (decisión
 * del 14/11/2026). Las fechas del período quedan bloqueadas desde que se registra, falte lo que falte.
 */
export const DIAS_DE_AVISO_NO_LABORABLE = 15;

/** "13/11/2026" a partir de `AAAA-MM-DD`. */
const fechaCorta = (fecha: string) => fecha.split('-').reverse().join('/');

/**
 * Registrar Período No Laborable (UC-64) y su consulta. Las fechas del período quedan bloqueadas
 * en la tienda y en los pedidos presenciales: esos módulos ya leen los períodos al calcular los
 * días disponibles.
 */
@Injectable()
export class PeriodosNoLaborablesService {
  constructor(
    private readonly configuracion: ConfiguracionService,
    private readonly pedidos: PedidosService,
  ) {}

  async listar(): Promise<PeriodoNoLaborableVista[]> {
    const hoy = fechaLocalISO();
    return (await this.configuracion.listarPeriodosNoLaborables()).map((p) =>
      aVista(p, hoy),
    );
  }

  /**
   * Para el aviso de la tienda: los períodos que todavía no terminaron y empiezan dentro de los
   * próximos 15 días, sin el motivo.
   */
  async proximos(): Promise<PeriodoCerrado[]> {
    const hoy = fechaLocalISO();
    const limite = sumarDias(hoy, DIAS_DE_AVISO_NO_LABORABLE);
    return (await this.configuracion.periodosNoLaborablesDesde(hoy))
      .filter(({ fechaDesde }) => fechaDesde <= limite)
      .map(({ fechaDesde, fechaHasta }) => ({ fechaDesde, fechaHasta }));
  }

  /**
   * Registra el período y devuelve los pedidos activos que se retiran dentro de él, para que el
   * Administrador los resuelva con cada cliente. No bloquea el registro por esos pedidos.
   */
  async registrar(
    datos: RegistrarPeriodoNoLaborableDto,
  ): Promise<PeriodoRegistrado> {
    const hoy = fechaLocalISO();
    if (datos.fechaDesde < hoy) {
      throw new ErrorDeCampo(
        'fechaDesde',
        'La fecha de inicio no puede ser anterior a hoy.',
      );
    }
    if (datos.fechaHasta < datos.fechaDesde) {
      throw new ErrorDeCampo(
        'fechaHasta',
        'La fecha de fin debe ser posterior o igual a la fecha de inicio.',
      );
    }
    const resultado = await this.configuracion.registrarPeriodoNoLaborable({
      fechaDesde: datos.fechaDesde,
      fechaHasta: datos.fechaHasta,
      motivo: datos.motivo,
    });
    if (resultado.superpuesto) {
      const { fechaDesde, fechaHasta, motivo } = resultado.superpuesto;
      throw new ErrorDeNegocio(
        `Se superpone con el período del ${fechaCorta(fechaDesde)} al ` +
          `${fechaCorta(fechaHasta)} (${motivo}). Elegí otras fechas o eliminá ese período.`,
        409,
      );
    }
    const afectados = await this.pedidos.listarActivosConRetiroEntre(
      datos.fechaDesde,
      datos.fechaHasta,
    );
    return {
      periodo: aVista(resultado.periodo, hoy),
      pedidosAfectados: afectados.map(aPedidoAfectado),
    };
  }

  /** Solo se elimina un período que todavía no empezó (por ejemplo, uno cargado por error). */
  async eliminar(id: string): Promise<void> {
    const periodo = await this.configuracion.buscarPeriodoNoLaborable(id);
    if (!periodo) {
      throw new ErrorDeNegocio(
        'No encontramos el período no laborable.',
        404,
        'NO_ENCONTRADO',
      );
    }
    const restriccion = restriccionEliminar(periodo, fechaLocalISO());
    if (restriccion) throw new ErrorDeNegocio(restriccion, 409);
    await this.configuracion.eliminarPeriodoNoLaborable(id);
  }
}

function restriccionEliminar(
  periodo: PeriodoNoLaborable,
  hoy: string,
): string | null {
  return periodo.fechaDesde <= hoy
    ? 'El período ya empezó: no se puede eliminar.'
    : null;
}

function aVista(
  periodo: PeriodoNoLaborable,
  hoy: string,
): PeriodoNoLaborableVista {
  return {
    id: periodo.id,
    fechaDesde: periodo.fechaDesde,
    fechaHasta: periodo.fechaHasta,
    motivo: periodo.motivo,
    terminado: periodo.fechaHasta < hoy,
    restriccionEliminar: restriccionEliminar(periodo, hoy),
  };
}

function aPedidoAfectado(pedido: Pedido): PedidoAfectado {
  const { persona } = pedido.cliente;
  return {
    id: pedido.id,
    numeroPedido: pedido.numeroPedido,
    cliente: `${persona.nombre} ${persona.apellido}`,
    telefono: persona.telefono,
    email: persona.email,
    fechaEntregaComprometida: pedido.fechaEntregaComprometida.toISOString(),
    estado: ETIQUETAS_ESTADO_PEDIDO[pedido.estado.nombre],
    tipoPedido: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
  };
}
