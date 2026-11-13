import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { ProveedoresModule } from '../proveedores/proveedores.module';
import { HistorialPrecioInsumo } from './entities/historial-precio-insumo.entity';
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

/** Ver en `ProveedoresModule` por qué los dos módulos se importan con `forwardRef`. */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Insumo,
      UnidadMedida,
      LoteInsumo,
      MovimientoInsumo,
      HistorialPrecioInsumo,
    ]),
    ConfiguracionModule,
    forwardRef(() => ProveedoresModule),
  ],
  controllers: [InsumosController],
  providers: [
    InsumosService,
    GestionInsumosService,
    LotesService,
    MovimientosInsumoService,
    VencimientosService,
  ],
  exports: [InsumosService, LotesService, VencimientosService],
})
export class InsumosModule {}
