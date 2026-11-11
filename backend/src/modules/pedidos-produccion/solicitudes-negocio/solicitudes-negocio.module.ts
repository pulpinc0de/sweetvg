import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CorreoModule } from '../../../integraciones/correo/correo.module';
import { EmpleadosModule } from '../../seguridad-acceso/empleados/empleados.module';
import { SolicitudPedidoOnline } from './entities/solicitud-pedido-online.entity';
import { SolicitudesNegocioService } from './solicitudes-negocio.service';
import { VencimientoDeSolicitudesService } from './vencimiento-solicitudes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([SolicitudPedidoOnline]),
    CorreoModule,
    EmpleadosModule,
  ],
  providers: [SolicitudesNegocioService, VencimientoDeSolicitudesService],
  exports: [SolicitudesNegocioService, VencimientoDeSolicitudesService],
})
export class SolicitudesNegocioModule {}
