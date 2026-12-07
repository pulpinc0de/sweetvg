import { Module } from '@nestjs/common';
import { AlmacenamientoModule } from '../../../integraciones/almacenamiento/almacenamiento.module';
import { ProductosModule } from '../../inventario-catalogo/productos/productos.module';
import { StockVidrieraModule } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.module';
import { CarritoModule } from '../carrito/carrito.module';
import { VentasModule } from '../../punto-venta/ventas/ventas.module';
import { CatalogoPublicoController } from './catalogo-publico.controller';
import { CatalogoPublicoService } from './catalogo-publico.service';

@Module({
  imports: [
    ProductosModule,
    StockVidrieraModule,
    AlmacenamientoModule,
    VentasModule,
    CarritoModule,
  ],
  controllers: [CatalogoPublicoController],
  providers: [CatalogoPublicoService],
})
export class CatalogoPublicoModule {}
