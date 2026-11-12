import { Module } from '@nestjs/common';
import { ClientesModule } from '../../clientes/clientes.module';
import { PagosModule } from '../../punto-venta/pagos/pagos.module';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { SolicitudesModule } from '../../tienda-online/solicitudes/solicitudes.module';
import { PedidosModule } from '../pedidos/pedidos.module';
import { SolicitudesNegocioModule } from '../solicitudes-negocio/solicitudes-negocio.module';
import { PedidosPresencialesController } from './pedidos-presenciales.controller';
import { PedidosPresencialesService } from './pedidos-presenciales.service';

/**
 * El pedido que se toma en el local. Usa las mismas opciones, cálculos y fechas de retiro que la
 * solicitud online (del módulo de solicitudes de la tienda) para que las reglas sean una sola.
 */
@Module({
  imports: [
    ClientesModule,
    ConfiguracionModule,
    PagosModule,
    PedidosModule,
    SolicitudesModule,
    SolicitudesNegocioModule,
  ],
  controllers: [PedidosPresencialesController],
  providers: [PedidosPresencialesService],
})
export class PedidosPresencialesModule {}
