import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { FormaTorta } from '../../pedidos-produccion/pedidos/entities/piso-torta.entity';
import { plazoCancelacionHorasDe } from '../../pedidos-produccion/pedidos/pedidos.calculos';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { TipoPedido } from '../../pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';
import {
  incluyeTorta,
  validarArmadoDeTorta,
} from '../../pedidos-produccion/solicitudes-negocio/solicitudes.calculos';
import { SolicitudesNegocioService } from '../../pedidos-produccion/solicitudes-negocio/solicitudes-negocio.service';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { OpcionesTortaService } from '../../reportes-automatizaciones/configuracion/opciones-torta.service';
import { CarritoService } from '../carrito/carrito.service';
import { PagosOnlineService } from '../pagos-online/pagos-online.service';
import type { SenaIniciada } from '../pagos-online/pagos-sena.service';
import { PedidosApartadosService } from '../pagos-online/pedidos-apartados.service';
import type { ComprarPedidoDto } from './dto/comprar-pedido.dto';
import { SolicitudesService } from './solicitudes.service';

const aTexto = (texto?: string) => (texto ? texto : null);

/**
 * Comprar una torta personalizada, una mesa dulce o ambas desde la tienda. Valida todo, calcula el
 * precio y aparta el pedido con sus insumos reservados mientras el cliente paga la seña. Cuando la
 * seña se acredita, el pedido nace "Señado"; si no la paga, se descarta (ver PedidosApartadosService).
 */
@Injectable()
export class CompraPedidoService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly solicitudes: SolicitudesService,
    private readonly negocio: SolicitudesNegocioService,
    private readonly pedidos: PedidosService,
    private readonly pagos: PagosService,
    private readonly pagosOnline: PagosOnlineService,
    private readonly apartados: PedidosApartadosService,
    private readonly carrito: CarritoService,
    private readonly configuracion: ConfiguracionService,
    private readonly opcionesTorta: OpcionesTortaService,
  ) {}

  async comprar(
    usuarioId: string,
    datos: ComprarPedidoDto,
  ): Promise<SenaIniciada> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    this.solicitudes.validarCoherencia(datos);
    if (datos.pisos?.length) {
      validarArmadoDeTorta(datos.pisos);
      datos.pisos = await this.opcionesTorta.normalizarPisos(datos.pisos);
    }
    if (datos.tipoPedido === TipoPedido.MesaDulce && !datos.aceptaTerminos) {
      throw new ErrorDeCampo(
        'aceptaTerminos',
        'Tenés que aceptar los términos y condiciones para comprar la mesa dulce.',
      );
    }
    const config = await this.configuracion.obtener();
    const imagenes = this.solicitudes.validarImagenes(
      datos.imagenes ?? [],
      cliente.id,
    );
    const fechaRetiro = await this.solicitudes.validarRetiro(datos, config);
    const { lineas, desglose, precios } = await this.solicitudes.presupuesto(
      datos,
      config,
    );
    if (datos.montoSenaInformado !== precios.sena) {
      throw new ErrorDeNegocio(
        'El precio cambió mientras armabas tu pedido. Revisá el resumen y volvé a confirmar.',
        409,
      );
    }

    const ahora = new Date();
    // Si dejó otra compra sin pagar, esa se abandona: no le ocupa el lugar de esta.
    await this.apartados.descartarLosDelCliente(cliente.id, ahora);

    const conTorta = incluyeTorta(datos.tipoPedido);
    const { pedido, pago } = await this.dataSource.transaction(
      async (manager) => {
        // De a un pedido por cliente a la vez: así el límite no se pasa con dos compras simultáneas.
        await this.negocio.bloquearAlCliente(manager, cliente.id);
        const activos = await this.negocio.contarActivasDelCliente(
          manager,
          cliente.id,
        );
        if (activos >= config.limitePedidosPorCliente) {
          throw new ErrorDeNegocio(
            'Ya tenés un pedido personalizado en curso. Vas a poder hacer otro cuando lo retires.',
            409,
          );
        }
        const pedido = await this.pedidos.crearApartado(manager, {
          clienteId: cliente.id,
          tipoPedido: datos.tipoPedido,
          cubierta: conTorta ? (datos.cubierta ?? null) : null,
          tematica: aTexto(datos.tematica),
          dedicatoria: conTorta ? aTexto(datos.dedicatoria) : null,
          imagenesReferencia: imagenes,
          fechaEntregaComprometida: fechaRetiro,
          montoTotal: precios.total,
          montoSena: precios.sena,
          porcentajeSena: config.porcentajeSenaDefecto,
          plazoCancelacionHoras: plazoCancelacionHorasDe(
            datos.tipoPedido,
            config,
          ),
          fechaLimiteSena: new Date(
            ahora.getTime() + config.minutosEsperaPago * 60_000,
          ),
          estimacion: desglose,
          pisos: (conTorta ? (datos.pisos ?? []) : []).map((piso) => ({
            forma: piso.forma,
            formaPersonalizada:
              piso.forma === FormaTorta.Otra
                ? aTexto(piso.formaPersonalizada)
                : null,
            pesoKg: piso.pesoKg,
            sabor: piso.sabor,
            saborPersonalizado: null,
            relleno: piso.relleno,
            rellenoPersonalizado: null,
          })),
          lineas: lineas.map((linea) => ({
            productoId: linea.productoId,
            modalidadId: linea.modalidadId,
            cantidad: linea.cantidad,
            precioUnitario: linea.precioUnitario,
          })),
          usuarioId,
          ahora,
        });
        const pago = await this.pagos.prepararPagoSena(manager, pedido);
        return { pedido, pago };
      },
    );

    try {
      const urlPago = await this.pagosOnline.iniciarCobroDeSena(
        pedido,
        pago,
        cliente.persona?.email ?? null,
      );
      return {
        pedidoId: pedido.id,
        numeroPedido: pedido.numeroPedido,
        montoSena: pago.monto,
        urlPago,
      };
    } catch (error) {
      // Sin el cobro abierto no hay compra: se libera lo apartado y el cliente puede reintentar.
      await this.apartados
        .descartar(pedido.id, new Date(), true)
        .catch(() => undefined);
      throw error;
    }
  }
}
