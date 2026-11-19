import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { PreciosModule } from '../precios/precios.module';
import { ProductosModule } from '../productos/productos.module';
import { ProveedoresModule } from '../proveedores/proveedores.module';
import { RecetasModule } from '../recetas/recetas.module';
import { AvisosDePrecioInsumo } from './avisos-precio-insumo';
import { AvisosDeStockBajo } from './avisos-stock-bajo';
import { ConsumoInsumosService } from './consumo-insumos.service';
import { Insumo } from './entities/insumo.entity';
import { LoteInsumo } from './entities/lote-insumo.entity';
import { MovimientoInsumo } from './entities/movimiento-insumo.entity';
import { UnidadMedida } from './entities/unidad-medida.entity';
import { GestionInsumosService } from './gestion-insumos.service';
import { InsumosController } from './insumos.controller';
import { InsumosService } from './insumos.service';
import { LotesService } from './lotes.service';
import { MovimientosInsumoService } from './movimientos-insumo.service';
import { VencimientosService } from './vencimientos.service';
import { ReservaInsumo } from './entities/reserva-insumo.entity';
import { ReservasInsumoService } from './reservas-insumo.service';
import { AvisosDeLoteNuevo } from './avisos-lote-nuevo';

/** Ver en `ProveedoresModule` por qué los dos módulos se importan con `forwardRef`. */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Insumo,
      UnidadMedida,
      LoteInsumo,
      MovimientoInsumo,
      ReservaInsumo,
    ]),
    ConfiguracionModule,
    PreciosModule,
    RecetasModule,
    ProductosModule,
    forwardRef(() => ProveedoresModule),
  ],
  controllers: [InsumosController],
  providers: [
    InsumosService,
    GestionInsumosService,
    LotesService,
    MovimientosInsumoService,
    VencimientosService,
    AvisosDePrecioInsumo,
    AvisosDeStockBajo,
    ConsumoInsumosService,
    ReservasInsumoService,
    AvisosDeLoteNuevo,
  ],
  exports: [
    ReservasInsumoService,
    AvisosDeLoteNuevo,
    ConsumoInsumosService,
    InsumosService,
    LotesService,
    VencimientosService,
    AvisosDePrecioInsumo,
    AvisosDeStockBajo,
  ],
})
export class InsumosModule {}
