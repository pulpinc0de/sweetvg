import { PedidosModule } from '../../pedidos-produccion/pedidos/pedidos.module';
import { Module } from '@nestjs/common';
import { PagosModule } from '../../punto-venta/pagos/pagos.module';
import { VentasModule } from '../../punto-venta/ventas/ventas.module';
import { CampanaReactivacionModule } from '../../reportes-automatizaciones/automatizaciones/campana-reactivacion/campana-reactivacion.module';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { CarritoModule } from '../carrito/carrito.module';
import { PagosOnlineModule } from '../pagos-online/pagos-online.module';
import { ComprasController } from './compras.controller';
import { ComprasService } from './compras.service';

@Module({
  imports: [
    CampanaReactivacionModule,
    CarritoModule,
    VentasModule,
    PagosModule,
    PagosOnlineModule,
    ConfiguracionModule,
    PedidosModule,
  ],
  controllers: [ComprasController],
  providers: [ComprasService],
  exports: [ComprasService],
})
export class ComprasModule {}
