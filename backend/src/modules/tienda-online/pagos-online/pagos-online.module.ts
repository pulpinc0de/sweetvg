import { Module } from '@nestjs/common';
import { MercadoPagoModule } from '../../../integraciones/mercadopago/mercadopago.module';
import { ClientesModule } from '../../clientes/clientes.module';
import { StockVidrieraModule } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.module';
import { PagosModule } from '../../punto-venta/pagos/pagos.module';
import { VentasModule } from '../../punto-venta/ventas/ventas.module';
import { CarritoModule } from '../carrito/carrito.module';
import { PagosOnlineController } from './pagos-online.controller';
import { PagosOnlineService } from './pagos-online.service';

@Module({
  imports: [
    MercadoPagoModule,
    PagosModule,
    VentasModule,
    StockVidrieraModule,
    CarritoModule,
    ClientesModule,
  ],
  controllers: [PagosOnlineController],
  providers: [PagosOnlineService],
  exports: [PagosOnlineService],
})
export class PagosOnlineModule {}
