import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { fechaLocalISO } from '../../../common/utils/fechas';
import { ClientesService } from '../../clientes/clientes.service';
import { NombreEstadoPedido } from '../../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import {
  calcularMontoAbonado,
  calcularSaldoPendiente,
} from '../../pedidos-produccion/pedidos/pedidos.calculos';
import {
  ETIQUETAS_ESTADO_PEDIDO,
  ETIQUETAS_TIPO_PAGO,
} from '../../pedidos-produccion/pedidos/pedidos.opciones';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { calcularVuelto } from './cobros.calculos';
import type { RegistrarCobroDto } from './dto/registrar-cobro.dto';
import { EstadoPago, TipoPago, type Pago } from './entities/pago.entity';
import { PagosService } from './pagos.service';

type TipoDeCobro = typeof TipoPago.Sena | typeof TipoPago.Saldo;

/** Qué se le puede cobrar hoy al pedido en el mostrador, o por qué no se puede. */
export interface EstadoDeCobro {
  pedidoId: string;
  numeroPedido: number;
  estadoPedido: string;
  montoTotal: number;
  montoAbonado: number;
  saldoPendiente: number;
  /** Lo que corresponde cobrar ahora; nulo si no se puede cobrar nada. */
  cobro: { tipo: TipoDeCobro; etiqueta: string; monto: number } | null;
  motivoSinCobro: string | null;
}

/** El comprobante que se muestra en pantalla después de registrar el cobro. */
export interface ReciboDeCobro {
  pagoId: string;
  numeroPedido: number;
  tipo: TipoDeCobro;
  tipoEtiqueta: string;
  monto: number;
  medioPago: string;
  montoRecibido: number | null;
  vuelto: number;
  comprobante: string | null;
  fechaHora: Date;
  montoAbonado: number;
  saldoPendiente: number;
  estadoPedido: string;
}

const pedidoNoEncontrado = () =>
  new ErrorDeNegocio('No encontramos ese pedido.', 404, 'NO_ENCONTRADO');

/**
 * Registrar Cobro de Seña o Saldo Final Presencial. El servidor decide qué corresponde cobrar:
 * la seña de un pedido que todavía la espera (por ejemplo, uno online que el cliente viene a
 * pagar al local) o todo el saldo de uno ya señado. Siempre por el monto exacto.
 */
@Injectable()
export class CobrosPresencialesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly pedidos: PedidosService,
    private readonly pagos: PagosService,
    private readonly clientes: ClientesService,
  ) {}

  async consultar(pedidoId: string): Promise<EstadoDeCobro> {
    const pedido = await this.pedidos.buscarPorId(pedidoId);
    if (!pedido) throw pedidoNoEncontrado();
    const pagos = await this.pagos.delPedido(pedidoId);
    return this.armarEstado(pedido, pagos, new Date());
  }

  async registrar(
    usuarioId: string,
    pedidoId: string,
    datos: RegistrarCobroDto,
  ): Promise<ReciboDeCobro> {
    const ahora = new Date();
    return this.dataSource.transaction(async (manager) => {
      // Con el pedido tomado, dos cobros a la vez (o un cobro y un pago online) no se pisan.
      const pedido = await this.pedidos.bloquearPorId(manager, pedidoId);
      if (!pedido) throw pedidoNoEncontrado();
      const pagos = await this.pagos.delPedido(pedidoId, manager);
      const estado = this.armarEstado(pedido, pagos, ahora);
      if (!estado.cobro) {
        throw new ErrorDeNegocio(estado.motivoSinCobro as string, 409);
      }
      const { tipo, monto } = estado.cobro;
      if (datos.montoACobrar !== monto) {
        throw new ErrorDeNegocio(
          datos.montoACobrar > monto
            ? 'El monto ingresado supera el saldo pendiente del pedido.'
            : 'El monto ingresado no cubre el saldo pendiente del pedido.',
          409,
        );
      }
      const vuelto = calcularVuelto(
        monto,
        datos.medioPago,
        datos.montoRecibido,
      );

      const pago = await this.pagos.registrarCobroPresencial(manager, {
        pedidoId,
        tipo,
        monto,
        medio: datos.medioPago,
        montoRecibido:
          datos.medioPago === 'Efectivo'
            ? (datos.montoRecibido as number)
            : null,
        comprobante: datos.comprobante || null,
        ahora,
      });
      let estadoPedido = pedido.estado.nombre;
      if (tipo === TipoPago.Sena) {
        // Igual que con la billetera virtual: pasa a "Señado" y se genera la orden de producción.
        const { pedido: senado } = await this.pedidos.acreditarSena(
          manager,
          pedidoId,
          ahora,
          usuarioId,
        );
        // Un pedido señado cuenta como compra: el cliente deja de figurar como inactivo.
        await this.clientes.registrarUltimaCompra(
          senado.cliente.id,
          fechaLocalISO(ahora),
          manager,
        );
        estadoPedido = NombreEstadoPedido.Senado;
      }

      const todos = [...pagos, pago];
      return {
        pagoId: pago.id,
        numeroPedido: pedido.numeroPedido,
        tipo,
        tipoEtiqueta: ETIQUETAS_TIPO_PAGO[tipo],
        monto,
        medioPago: datos.medioPago,
        montoRecibido: pago.montoRecibido,
        vuelto,
        comprobante: pago.comprobante,
        fechaHora: ahora,
        montoAbonado: calcularMontoAbonado(todos),
        saldoPendiente: calcularSaldoPendiente(pedido.montoTotal, todos),
        estadoPedido: ETIQUETAS_ESTADO_PEDIDO[estadoPedido],
      };
    });
  }

  private armarEstado(
    pedido: Pedido,
    pagos: Pago[],
    ahora: Date,
  ): EstadoDeCobro {
    const saldoPendiente = calcularSaldoPendiente(pedido.montoTotal, pagos);
    const base = {
      pedidoId: pedido.id,
      numeroPedido: pedido.numeroPedido,
      estadoPedido: ETIQUETAS_ESTADO_PEDIDO[pedido.estado.nombre],
      montoTotal: pedido.montoTotal,
      montoAbonado: calcularMontoAbonado(pagos),
      saldoPendiente,
    };
    const sinCobro = (motivo: string): EstadoDeCobro => ({
      ...base,
      cobro: null,
      motivoSinCobro: motivo,
    });
    const conCobro = (tipo: TipoDeCobro, monto: number): EstadoDeCobro => ({
      ...base,
      cobro: { tipo, etiqueta: ETIQUETAS_TIPO_PAGO[tipo], monto },
      motivoSinCobro: null,
    });

    switch (pedido.estado.nombre) {
      case NombreEstadoPedido.Cancelado:
        return sinCobro(
          'El pedido está cancelado: no se le puede registrar un cobro.',
        );
      case NombreEstadoPedido.PendienteDeSena:
        if (pedido.fechaLimiteSena && pedido.fechaLimiteSena <= ahora) {
          return sinCobro(
            'Venció el plazo para pagar la seña: el pedido se va a cancelar.',
          );
        }
        if (pagos.some((p) => p.estado === EstadoPago.PendienteConfirmacion)) {
          return sinCobro(
            'El cliente tiene un pago con billetera virtual en curso. Esperá unos minutos a que se confirme o se rechace antes de cobrar en el local.',
          );
        }
        return conCobro(TipoPago.Sena, pedido.montoSena);
      default:
        if (saldoPendiente <= 0) {
          return sinCobro('El pedido ya está pagado por completo.');
        }
        if (pagos.some((p) => p.estado === EstadoPago.PendienteConfirmacion)) {
          return sinCobro(
            'El cliente está pagando el saldo con billetera virtual. Esperá unos minutos a que se confirme o se rechace antes de cobrarlo en el local.',
          );
        }
        return conCobro(TipoPago.Saldo, saldoPendiente);
    }
  }
}
