import { IsIn } from 'class-validator';
import { TipoPedido } from '../../../pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';

export class ConsultaHorariosDto {
  @IsIn(Object.values(TipoPedido), {
    message: 'Elegí qué querés pedir: torta, mesa dulce o ambas.',
  })
  tipo!: TipoPedido;
}
