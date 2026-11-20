import { ConfirmacionDeSaldoService } from './confirmacion-saldo.service';
import { PagosSaldoService } from './pagos-saldo.service';
import { Module } from '@nestjs/common';
import { CorreoModule } from '../../../integraciones/correo/correo.module';
import { MercadoPagoModule } from '../../../integraciones/mercadopago/mercadopago.module';
import { ClientesModule } from '../../clientes/clientes.module';
import { StockVidrieraModule } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.module';
import { PedidosModule } from '../../pedidos-produccion/pedidos/pedidos.module';
import { PagosModule } from '../../punto-venta/pagos/pagos.module';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { VentasModule } from '../../punto-venta/ventas/ventas.module';
import { EmpleadosModule } from '../../seguridad-acceso/empleados/empleados.module';
import { CarritoModule } from '../carrito/carrito.module';
import { ConfirmacionDeSenaService } from './confirmacion-sena.service';
import { DesistirPedidoService } from './desistir-pedido.service';
import { PagosOnlineController } from './pagos-online.controller';
import { PagosOnlineService } from './pagos-online.service';
import { PagosSenaService } from './pagos-sena.service';
import { PedidosApartadosService } from './pedidos-apartados.service';
import { SenaImpagaService } from './sena-impaga.service';

@Module({
  imports: [
    CorreoModule,
    MercadoPagoModule,
    PagosModule,
    VentasModule,
    StockVidrieraModule,
    CarritoModule,
    ClientesModule,
    PedidosModule,
    EmpleadosModule,
    ConfiguracionModule,
  ],
  controllers: [PagosOnlineController],
  providers: [
    PagosOnlineService,
    ConfirmacionDeSenaService,
    ConfirmacionDeSaldoService,
    PagosSenaService,
    PagosSaldoService,
    SenaImpagaService,
    DesistirPedidoService,
    PedidosApartadosService,
  ],
  exports: [
    PagosOnlineService,
    SenaImpagaService,
    DesistirPedidoService,
    PedidosApartadosService,
  ],
})
export class PagosOnlineModule {}
