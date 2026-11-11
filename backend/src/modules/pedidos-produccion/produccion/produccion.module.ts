import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { OrdenDeProduccion } from './entities/orden-de-produccion.entity';
import { ProduccionService } from './produccion.service';

@Module({
  imports: [TypeOrmModule.forFeature([OrdenDeProduccion]), ConfiguracionModule],
  providers: [ProduccionService],
  exports: [ProduccionService],
})
export class ProduccionModule {}
