import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductosModule } from '../../inventario-catalogo/productos/productos.module';
import { StockVidrieraModule } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.module';
import { ClientesModule } from '../../clientes/clientes.module';
import { EmpleadosModule } from '../../seguridad-acceso/empleados/empleados.module';
import { CarritoController } from './carrito.controller';
import { CarritoService } from './carrito.service';
import { CarritoOnline } from './entities/carrito-online.entity';
import { ItemCarrito } from './entities/item-carrito.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([CarritoOnline, ItemCarrito]),
    ProductosModule,
    StockVidrieraModule,
    ClientesModule,
    EmpleadosModule,
  ],
  controllers: [CarritoController],
  providers: [CarritoService],
  exports: [CarritoService],
})
export class CarritoModule {}
