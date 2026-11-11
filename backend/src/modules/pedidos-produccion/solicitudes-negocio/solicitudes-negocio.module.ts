import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SolicitudPedidoOnline } from './entities/solicitud-pedido-online.entity';
import { SolicitudesNegocioService } from './solicitudes-negocio.service';

@Module({
  imports: [TypeOrmModule.forFeature([SolicitudPedidoOnline])],
  providers: [SolicitudesNegocioService],
  exports: [SolicitudesNegocioService],
})
export class SolicitudesNegocioModule {}
