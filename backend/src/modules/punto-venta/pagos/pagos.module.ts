import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientesModule } from '../../clientes/clientes.module';
import { PedidosModule } from '../../pedidos-produccion/pedidos/pedidos.module';
import { CobrosPresencialesService } from './cobros-presenciales.service';
import { CobrosController } from './cobros.controller';
import { MedioPago } from './entities/medio-pago.entity';
import { Pago } from './entities/pago.entity';
import { PagosService } from './pagos.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Pago, MedioPago]),
    PedidosModule,
    ClientesModule,
  ],
  controllers: [CobrosController],
  providers: [PagosService, CobrosPresencialesService],
  exports: [PagosService],
})
export class PagosModule {}
