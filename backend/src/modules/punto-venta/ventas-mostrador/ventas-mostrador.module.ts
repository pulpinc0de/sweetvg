import { Module } from '@nestjs/common';
import { ClientesModule } from '../../clientes/clientes.module';
import { ProductosModule } from '../../inventario-catalogo/productos/productos.module';
import { StockVidrieraModule } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.module';
import { PedidosModule } from '../../pedidos-produccion/pedidos/pedidos.module';
import { CampanaReactivacionModule } from '../../reportes-automatizaciones/automatizaciones/campana-reactivacion/campana-reactivacion.module';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { EmpleadosModule } from '../../seguridad-acceso/empleados/empleados.module';
import { PagosModule } from '../pagos/pagos.module';
import { VentasModule } from '../ventas/ventas.module';
import { VentasMostradorController } from './ventas-mostrador.controller';
import { VentasMostradorService } from './ventas-mostrador.service';

/**
 * Las ventas de mostrador. Va aparte del módulo de ventas porque usa clientes, y el módulo de
 * clientes ya usa el de ventas para el historial (así no se forma un ciclo).
 */
@Module({
  imports: [
    CampanaReactivacionModule,
    ClientesModule,
    ConfiguracionModule,
    EmpleadosModule,
    PagosModule,
    PedidosModule,
    ProductosModule,
    StockVidrieraModule,
    VentasModule,
  ],
  controllers: [VentasMostradorController],
  providers: [VentasMostradorService],
})
export class VentasMostradorModule {}
