import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SolicitudPedidoOnline } from './entities/solicitud-pedido-online.entity';

/**
 * Las solicitudes online ya no se crean: el cliente compra el pedido directamente. La tabla queda
 * registrada hasta la migración que la borra, porque los pedidos anteriores la referencian.
 */
@Module({
  imports: [TypeOrmModule.forFeature([SolicitudPedidoOnline])],
})
export class SolicitudesNegocioModule {}
