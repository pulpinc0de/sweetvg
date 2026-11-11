import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProduccionModule } from '../produccion/produccion.module';
import { Pedido } from './entities/pedido.entity';
import { PedidosService } from './pedidos.service';

@Module({
  imports: [TypeOrmModule.forFeature([Pedido]), ProduccionModule],
  providers: [PedidosService],
  exports: [PedidosService],
})
export class PedidosModule {}
