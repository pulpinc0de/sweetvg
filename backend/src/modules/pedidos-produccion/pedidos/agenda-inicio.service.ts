import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import {
  diaDeLaSemana,
  fechaLocalISO,
  instanteLocal,
  minutosDelDia,
  sumarDias,
} from '../../../common/utils/fechas';
import { VentasService } from '../../punto-venta/ventas/ventas.service';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { ETIQUETAS_TIPO_PEDIDO } from '../solicitudes-negocio/solicitudes.opciones';
import { ConsultaPedidosService } from './consulta-pedidos.service';
import type {
  AgendaDelInicio,
  RetiroDelDia,
} from './dto/respuesta-agenda-inicio.dto';
import { Pedido } from './entities/pedido.entity';
import {
  ESTADOS_DE_LA_AGENDA,
  ETIQUETAS_ESTADO_PEDIDO,
} from './pedidos.opciones';

export const DIAS_DE_RETIROS = 7;
export const SEMANAS_DE_CARGA = 4;

const ETIQUETA_COMPRA_PENDIENTE = 'Pagada, sin retirar';

const hora = (momento: Date) => {
  const minutos = minutosDelDia(momento);
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
};

const nombreDe = (persona?: { nombre: string; apellido: string } | null) =>
  persona ? `${persona.nombre} ${persona.apellido}` : 'Consumidor final';

/** La agenda del inicio del panel. Solo lectura. */
@Injectable()
export class AgendaInicioService {
  constructor(
    @InjectRepository(Pedido) private readonly pedidos: Repository<Pedido>,
    private readonly consulta: ConsultaPedidosService,
    private readonly ventas: VentasService,
    private readonly configuracion: ConfiguracionService,
  ) {}

  /**
   * Los retiros pendientes desde hoy y por una semana (pedidos en curso y compras online pagadas),
   * y la carga de esta semana y las siguientes frente a la capacidad semanal.
   */
  async obtener(): Promise<AgendaDelInicio> {
    const hoy = fechaLocalISO(new Date());
    const fechas = Array.from({ length: DIAS_DE_RETIROS }, (_, i) =>
      sumarDias(hoy, i),
    );
    const desde = instanteLocal(hoy, '00:00');
    const hasta = new Date(
      instanteLocal(sumarDias(hoy, DIAS_DE_RETIROS), '00:00').getTime() - 1,
    );
    const lunes = sumarDias(hoy, 1 - diaDeLaSemana(hoy));
    const config = await this.configuracion.obtener();

    const [pedidos, compras, periodos, semanas] = await Promise.all([
      this.pedidos.find({
        where: {
          estado: { nombre: In([...ESTADOS_DE_LA_AGENDA]) },
          fechaEntregaComprometida: Between(desde, hasta),
        },
        relations: { estado: true, cliente: { persona: true } },
      }),
      this.ventas.pendientesDeRetiroEntre(desde, hasta),
      this.configuracion.periodosNoLaborablesDesde(hoy),
      Promise.all(
        Array.from({ length: SEMANAS_DE_CARGA }, (_, i) =>
          this.consulta.cargaDeLaSemana(sumarDias(lunes, i * 7), config),
        ),
      ),
    ]);

    const retiros: { momento: Date; retiro: RetiroDelDia }[] = [
      ...pedidos.map((pedido) => ({
        momento: pedido.fechaEntregaComprometida,
        retiro: {
          tipo: 'Pedido' as const,
          id: pedido.id,
          numero: pedido.numeroPedido,
          cliente: nombreDe(pedido.cliente.persona),
          hora: hora(pedido.fechaEntregaComprometida),
          detalle: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
          estadoEtiqueta: ETIQUETAS_ESTADO_PEDIDO[pedido.estado.nombre],
        },
      })),
      ...compras.map((venta) => {
        const momento = venta.fechaHoraRetiro as Date;
        return {
          momento,
          retiro: {
            tipo: 'CompraOnline' as const,
            id: venta.id,
            numero: venta.numeroVenta,
            cliente: nombreDe(venta.cliente?.persona),
            hora: hora(momento),
            detalle: 'Compra online',
            estadoEtiqueta: ETIQUETA_COMPRA_PENDIENTE,
          },
        };
      }),
    ].sort((a, b) => a.momento.getTime() - b.momento.getTime());

    return {
      dias: fechas.map((fecha) => ({
        fecha,
        noLaborable:
          periodos.find((p) => p.fechaDesde <= fecha && fecha <= p.fechaHasta)
            ?.motivo ?? null,
        retiros: retiros
          .filter((r) => fechaLocalISO(r.momento) === fecha)
          .map((r) => r.retiro),
      })),
      semanas,
      umbralAlerta:
        (config.capacidadMaxSemanal * config.porcentajeAlertaCapacidad) / 100,
    };
  }
}
