import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RecetasModule } from '../../inventario-catalogo/recetas/recetas.module';
import { ConfiguracionController } from './configuracion.controller';
import { ConfiguracionService } from './configuracion.service';
import { OpcionesTortaController } from './opciones-torta.controller';
import { OpcionesTortaService } from './opciones-torta.service';
import { ConfiguracionSistema } from './entities/configuracion-sistema.entity';
import { HorarioAtencion } from './entities/horario-atencion.entity';
import { OpcionTorta } from './entities/opcion-torta.entity';
import { PeriodoNoLaborable } from './entities/periodo-no-laborable.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ConfiguracionSistema,
      HorarioAtencion,
      PeriodoNoLaborable,
      OpcionTorta,
    ]),
    // Para ofrecer solo los sabores y rellenos con receta. Recetas no depende de ningún módulo.
    RecetasModule,
  ],
  controllers: [ConfiguracionController, OpcionesTortaController],
  providers: [ConfiguracionService, OpcionesTortaService],
  exports: [ConfiguracionService, OpcionesTortaService],
})
export class ConfiguracionModule {}
