import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlmacenamientoModule } from '../../../integraciones/almacenamiento/almacenamiento.module';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { ProduccionModule } from '../produccion/produccion.module';
import { ConsultaPedidosService } from './consulta-pedidos.service';
import { GestionPedidosService } from './gestion-pedidos.service';
import { Pedido } from './entities/pedido.entity';
import { PedidosController } from './pedidos.controller';
import { PedidosService } from './pedidos.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Pedido]),
    AlmacenamientoModule,
    ProduccionModule,
    ConfiguracionModule,
  ],
  controllers: [PedidosController],
  providers: [PedidosService, ConsultaPedidosService, GestionPedidosService],
  exports: [PedidosService],
})
export class PedidosModule {}
