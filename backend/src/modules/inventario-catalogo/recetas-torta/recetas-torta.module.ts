import { Module } from '@nestjs/common';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { InsumosModule } from '../insumos/insumos.module';
import { RecetasModule } from '../recetas/recetas.module';
import { RecetasTortaController } from './recetas-torta.controller';
import { RecetasTortaService } from './recetas-torta.service';

/** Recetas por kilo de los sabores y rellenos de torta (para saber qué insumos lleva una torta). */
@Module({
  imports: [ConfiguracionModule, RecetasModule, InsumosModule],
  controllers: [RecetasTortaController],
  providers: [RecetasTortaService],
  exports: [RecetasTortaService],
})
export class RecetasTortaModule {}
