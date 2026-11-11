import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ComprasModule } from '../../../tienda-online/compras/compras.module';
import { TareasProgramadasService } from './tareas-programadas.service';

@Module({
  imports: [ScheduleModule.forRoot(), ComprasModule],
  providers: [TareasProgramadasService],
})
export class TareasProgramadasModule {}
