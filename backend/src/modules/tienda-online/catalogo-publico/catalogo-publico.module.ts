import { Module } from '@nestjs/common';
import { AlmacenamientoModule } from '../../../integraciones/almacenamiento/almacenamiento.module';
import { ProductosModule } from '../../inventario-catalogo/productos/productos.module';
import { StockVidrieraModule } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.module';
import { CatalogoPublicoController } from './catalogo-publico.controller';
import { CatalogoPublicoService } from './catalogo-publico.service';

@Module({
  imports: [ProductosModule, StockVidrieraModule, AlmacenamientoModule],
  controllers: [CatalogoPublicoController],
  providers: [CatalogoPublicoService],
})
export class CatalogoPublicoModule {}
