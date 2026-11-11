import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfiguracionController } from './configuracion.controller';
import { ConfiguracionService } from './configuracion.service';
import { ConfiguracionSistema } from './entities/configuracion-sistema.entity';
import { HorarioAtencion } from './entities/horario-atencion.entity';
import { PeriodoNoLaborable } from './entities/periodo-no-laborable.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ConfiguracionSistema,
      HorarioAtencion,
      PeriodoNoLaborable,
    ]),
  ],
  controllers: [ConfiguracionController],
  providers: [ConfiguracionService],
  exports: [ConfiguracionService],
})
export class ConfiguracionModule {}
