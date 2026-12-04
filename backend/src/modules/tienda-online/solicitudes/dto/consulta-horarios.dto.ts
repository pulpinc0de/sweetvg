import { IsIn } from 'class-validator';
import { TipoPedido } from '../../../pedidos-produccion/pedidos/entities/tipos-pedido';

export class ConsultaHorariosDto {
  @IsIn(Object.values(TipoPedido), {
    message: 'Elegí qué querés pedir: torta, mesa dulce o ambas.',
  })
  tipo!: TipoPedido;
}
