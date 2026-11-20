import { Module } from '@nestjs/common';
import { AlmacenamientoModule } from '../../../integraciones/almacenamiento/almacenamiento.module';
import { CorreoModule } from '../../../integraciones/correo/correo.module';
import { ClientesModule } from '../../clientes/clientes.module';
import { ProductosModule } from '../../inventario-catalogo/productos/productos.module';
import { PedidosModule } from '../../pedidos-produccion/pedidos/pedidos.module';
import { PagosModule } from '../../punto-venta/pagos/pagos.module';
import { SolicitudesNegocioModule } from '../../pedidos-produccion/solicitudes-negocio/solicitudes-negocio.module';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { EmpleadosModule } from '../../seguridad-acceso/empleados/empleados.module';
import { CarritoModule } from '../carrito/carrito.module';
import { ComprasModule } from '../compras/compras.module';
import { PagosOnlineModule } from '../pagos-online/pagos-online.module';
import { CompraPedidoService } from './compra-pedido.service';
import { MisPedidosController } from './mis-pedidos.controller';
import { MisPedidosService } from './mis-pedidos.service';
import { SolicitudesController } from './solicitudes.controller';
import { SolicitudesService } from './solicitudes.service';

@Module({
  imports: [
    AlmacenamientoModule,
    CorreoModule,
    ComprasModule,
    ClientesModule,
    EmpleadosModule,
    ProductosModule,
    ConfiguracionModule,
    SolicitudesNegocioModule,
    CarritoModule,
    PedidosModule,
    PagosOnlineModule,
    PagosModule,
  ],
  controllers: [SolicitudesController, MisPedidosController],
  providers: [SolicitudesService, MisPedidosService, CompraPedidoService],
  // El pedido que se toma en el local usa las mismas opciones, cálculos y fechas de retiro.
  exports: [SolicitudesService],
})
export class SolicitudesModule {}
