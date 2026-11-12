import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { SolicitudesNegocioModule } from '../../../pedidos-produccion/solicitudes-negocio/solicitudes-negocio.module';
import { ComprasModule } from '../../../tienda-online/compras/compras.module';
import { PagosOnlineModule } from '../../../tienda-online/pagos-online/pagos-online.module';
import { TareasProgramadasService } from './tareas-programadas.service';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ComprasModule,
    SolicitudesNegocioModule,
    PagosOnlineModule,
  ],
  providers: [TareasProgramadasService],
})
export class TareasProgramadasModule {}
