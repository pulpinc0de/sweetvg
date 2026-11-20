import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { formatearMonto } from '../../../common/utils/dinero';
import {
  fechaLocalISO,
  instanteLocal,
  sumarDias,
} from '../../../common/utils/fechas';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { calcularDiasDeRetiro } from '../../tienda-online/compras/retiro.calculos';
import { EstadoOrdenDeProduccion } from '../produccion/entities/orden-de-produccion.entity';
import { ProduccionService } from '../produccion/produccion.service';
import type { TipoPedido } from '../solicitudes-negocio/entities/solicitud-pedido-online.entity';
import {
  anticipacionMinimaDias,
  incluyeTorta,
  validarAnticipacionMaxima,
} from '../solicitudes-negocio/solicitudes.calculos';
import type { CancelarPedidoNegocioDto } from './dto/cancelar-pedido-negocio.dto';
import type { EstadoVistoDto } from './dto/estado-visto.dto';
import type { ModificarPedidoDto } from './dto/modificar-pedido.dto';
import { NombreEstadoPedido } from './entities/estado-pedido.entity';
import type { Pedido } from './entities/pedido.entity';
import {
  CampoModificable,
  camposModificables,
  motivoParaNoAvanzar,
  motivoParaNoCancelar,
  motivoParaNoModificar,
  siguienteEstado,
} from './pedidos.reglas';
import { AvisoPedidoListoService } from './aviso-pedido-listo.service';
import { PedidosService } from './pedidos.service';

/** Cuántos días hacia adelante se buscan para sugerir la próxima fecha disponible. */
const DIAS_A_REVISAR = 365;

const pedidoNoEncontrado = () =>
  new ErrorDeNegocio('No encontramos ese pedido.', 404, 'NO_ENCONTRADO');

const estadoCambiado = () =>
  new ErrorDeNegocio(
    'El pedido cambió de estado mientras lo mirabas. Revisalo y volvé a intentarlo.',
    409,
  );

const ETIQUETAS_CAMPO: Record<CampoModificable, string> = {
  [CampoModificable.FechaRetiro]: 'La fecha de retiro',
  [CampoModificable.Tematica]: 'La temática',
  [CampoModificable.Dedicatoria]: 'La dedicatoria',
  [CampoModificable.NotasProduccion]: 'Las notas de producción',
};

/** `AAAA-MM-DD` → `DD/MM/AAAA`. */
const comoFecha = (fecha: string) =>
  `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;

/**
 * Lo que el personal cambia de un pedido: Modificar Pedido (diseño, notas y, mientras está señado,
 * la fecha de retiro) y Cancelar Pedido Presencial (la cancelación que hace el negocio, sin
 * reintegro de la seña). Siempre con el pedido bloqueado y sobre el estado que vio el operador.
 */
@Injectable()
export class GestionPedidosService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly pedidos: PedidosService,
    private readonly produccion: ProduccionService,
    private readonly configuracion: ConfiguracionService,
    private readonly avisoListo: AvisoPedidoListoService,
  ) {}

  async modificar(id: string, datos: ModificarPedidoDto): Promise<void> {
    const ahora = new Date();
    await this.dataSource.transaction(async (manager) => {
      const pedido = await this.tomar(manager, id, datos.estadoVisto);
      const motivo = motivoParaNoModificar(pedido.estado.nombre);
      if (motivo) throw new ErrorDeNegocio(motivo, 409);
      const permitidos = new Set(camposModificables(pedido.estado.nombre));
      const exigir = (campo: CampoModificable, nombre: string) => {
        if (!permitidos.has(campo)) {
          throw new ErrorDeCampo(
            nombre,
            `${ETIQUETAS_CAMPO[campo]} ya no se puede cambiar: el pedido está en producción.`,
          );
        }
      };

      const cambios: Parameters<PedidosService['actualizarDatos']>[2] = {};
      let nuevaFecha: Date | null = null;
      if (datos.fecha !== undefined && datos.hora !== undefined) {
        const elegida = instanteLocal(datos.fecha, datos.hora);
        if (elegida.getTime() !== pedido.fechaEntregaComprometida.getTime()) {
          exigir(CampoModificable.FechaRetiro, 'fecha');
          nuevaFecha = await this.validarRetiro(
            pedido.tipoPedido,
            datos.fecha,
            datos.hora,
            ahora,
          );
          cambios.fechaEntregaComprometida = nuevaFecha;
        }
      }
      const textos: [
        CampoModificable,
        'tematica' | 'dedicatoria' | 'notasProduccion',
      ][] = [
        [CampoModificable.Tematica, 'tematica'],
        [CampoModificable.Dedicatoria, 'dedicatoria'],
        [CampoModificable.NotasProduccion, 'notasProduccion'],
      ];
      for (const [campo, nombre] of textos) {
        const valor = datos[nombre];
        if (valor === undefined) continue;
        const nuevo = valor || null;
        if (nuevo === pedido[nombre]) continue;
        exigir(campo, nombre);
        if (
          nombre === 'dedicatoria' &&
          nuevo &&
          !incluyeTorta(pedido.tipoPedido)
        ) {
          throw new ErrorDeCampo(
            'dedicatoria',
            'Un pedido de solo mesa dulce no lleva dedicatoria.',
          );
        }
        cambios[nombre] = nuevo;
      }

      if (Object.keys(cambios).length === 0) {
        throw new ErrorDeNegocio(
          'No hay cambios para guardar.',
          400,
          'DATOS_INVALIDOS',
        );
      }
      await this.pedidos.actualizarDatos(manager, id, cambios);
      if (nuevaFecha) {
        await this.produccion.reprogramar(manager, id, nuevaFecha, ahora);
      }
    });
  }

  /** El negocio cancela el pedido: la seña se retiene y la orden, que no empezó, sale de la agenda. */
  async cancelar(
    usuarioId: string,
    id: string,
    datos: CancelarPedidoNegocioDto,
  ): Promise<void> {
    const ahora = new Date();
    await this.dataSource.transaction(async (manager) => {
      const pedido = await this.tomar(manager, id, datos.estadoVisto);
      const motivo = motivoParaNoCancelar(
        {
          estado: pedido.estado.nombre,
          plazoCancelacionHoras: pedido.plazoCancelacionHoras,
          fechaAcreditacionSena: pedido.fechaAcreditacionSena,
        },
        ahora,
      );
      if (motivo) throw new ErrorDeNegocio(motivo, 409);

      await this.pedidos.cambiarEstado(
        manager,
        id,
        NombreEstadoPedido.Cancelado,
        usuarioId,
        ahora,
        { motivoCancelacion: datos.motivo },
      );
      await this.produccion.eliminarOrden(manager, id);
    });
  }

  /**
   * Gestionar Estado de Producción del Pedido: un paso por vez (Iniciar producción, Marcar como
   * listo, Confirmar entrega). Para entregar, el pedido tiene que estar pagado por completo: si
   * queda saldo, primero se registra su cobro. La orden de producción acompaña cada paso.
   */
  async avanzar(
    usuarioId: string,
    id: string,
    datos: EstadoVistoDto,
  ): Promise<void> {
    const ahora = new Date();
    const nuevoEstado = await this.dataSource.transaction(async (manager) => {
      const pedido = await this.tomar(manager, id, datos.estadoVisto);
      const siguiente = siguienteEstado(pedido.estado.nombre);
      if (!siguiente) {
        throw new ErrorDeNegocio(
          motivoParaNoAvanzar(pedido.estado.nombre),
          409,
        );
      }
      if (siguiente.estado === NombreEstadoPedido.Entregado) {
        const saldo = await this.pedidos.saldoPendiente(manager, id);
        if (saldo > 0) {
          throw new ErrorDeNegocio(
            `El pedido tiene un saldo pendiente de ${formatearMonto(saldo)}. Registrá el cobro del saldo antes de confirmar la entrega.`,
            409,
          );
        }
      }

      await this.pedidos.cambiarEstado(
        manager,
        id,
        siguiente.estado,
        usuarioId,
        ahora,
      );
      if (siguiente.estado === NombreEstadoPedido.EnProduccion) {
        await this.produccion.cambiarEstadoOrden(
          manager,
          id,
          EstadoOrdenDeProduccion.EnProduccion,
        );
      } else if (siguiente.estado === NombreEstadoPedido.ListoParaEntrega) {
        await this.produccion.cambiarEstadoOrden(
          manager,
          id,
          EstadoOrdenDeProduccion.Lista,
        );
      }
      return siguiente.estado;
    });
    // El aviso sale cuando el cambio ya quedó guardado: si el correo falla, el pedido igual está listo.
    if (nuevoEstado === NombreEstadoPedido.ListoParaEntrega) {
      await this.avisoListo.avisar(id);
    }
  }

  /** El pedido bloqueado, en el estado que vio el operador. */
  private async tomar(
    manager: EntityManager,
    id: string,
    estadoVisto: NombreEstadoPedido,
  ): Promise<Pedido> {
    const pedido = await this.pedidos.bloquearPorId(manager, id);
    if (!pedido) throw pedidoNoEncontrado();
    if (pedido.estado.nombre !== estadoVisto) throw estadoCambiado();
    return pedido;
  }

  /**
   * La nueva fecha de retiro sigue las mismas reglas que al tomar el pedido: la anticipación
   * mínima del tipo contada desde hoy, un día en que se atiende (no laborable no) y una hora del
   * horario de atención. Si no cumple la anticipación, indica la próxima fecha disponible.
   */
  private async validarRetiro(
    tipo: TipoPedido,
    fecha: string,
    hora: string,
    ahora: Date,
  ): Promise<Date> {
    const [config, tramos, periodos] = await Promise.all([
      this.configuracion.obtener(),
      this.configuracion.horariosDeAtencion(),
      this.configuracion.periodosNoLaborablesDesde(fechaLocalISO(ahora)),
    ]);
    const anticipacionDias = anticipacionMinimaDias(tipo, config);
    const dias = calcularDiasDeRetiro(tramos, periodos, ahora, {
      anticipacionDias,
      cantidadDeDias: DIAS_A_REVISAR,
    });
    const proxima = dias.find((d) => d.horas.length > 0)?.fecha;

    if (fecha < sumarDias(fechaLocalISO(ahora), anticipacionDias)) {
      throw new ErrorDeCampo(
        'fecha',
        `La fecha seleccionada no cumple con el tiempo mínimo de anticipación requerido para este tipo de pedido.${proxima ? ` La próxima fecha disponible es el ${comoFecha(proxima)}.` : ''}`,
      );
    }
    validarAnticipacionMaxima(
      fecha,
      fechaLocalISO(ahora),
      config.anticipacionMaximaDias,
    );
    const dia = dias.find((d) => d.fecha === fecha && d.horas.length > 0);
    if (!dia) {
      throw new ErrorDeCampo(
        'fecha',
        'Ese día no se atiende o es no laborable. Elegí otro día.',
      );
    }
    if (!dia.horas.includes(hora)) {
      throw new ErrorDeCampo(
        'hora',
        'Elegí una hora dentro del horario de atención.',
      );
    }
    return instanteLocal(fecha, hora);
  }
}
