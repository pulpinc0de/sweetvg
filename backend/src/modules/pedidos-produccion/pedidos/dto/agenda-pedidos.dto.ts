import { IsIn, IsOptional } from 'class-validator';
import { TipoPedido } from '../../solicitudes-negocio/entities/solicitud-pedido-online.entity';
import {
  ESTADOS_DE_LA_AGENDA,
  type EstadoDeLaAgenda,
} from '../pedidos.opciones';
import { FiltrosDeFechaDto } from './filtros-de-fecha.dto';

export class AgendaPedidosDto extends FiltrosDeFechaDto {
  @IsOptional()
  @IsIn(ESTADOS_DE_LA_AGENDA, {
    message:
      'La agenda muestra solo pedidos señados, en producción o listos para retirar.',
  })
  estado?: EstadoDeLaAgenda;

  @IsOptional()
  @IsIn(Object.values(TipoPedido), {
    message: 'Elegí un tipo de pedido de la lista.',
  })
  tipo?: TipoPedido;
}
