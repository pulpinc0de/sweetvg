import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlmacenamientoModule } from '../../../integraciones/almacenamiento/almacenamiento.module';
import { CorreoModule } from '../../../integraciones/correo/correo.module';
import { ProductosModule } from '../../inventario-catalogo/productos/productos.module';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { EmpleadosModule } from '../../seguridad-acceso/empleados/empleados.module';
import { PedidosModule } from '../pedidos/pedidos.module';
import { SolicitudPedidoOnline } from './entities/solicitud-pedido-online.entity';
import { GestionSolicitudesController } from './gestion-solicitudes.controller';
import { GestionSolicitudesService } from './gestion-solicitudes.service';
import { SolicitudesNegocioService } from './solicitudes-negocio.service';
import { VencimientoDeSolicitudesService } from './vencimiento-solicitudes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([SolicitudPedidoOnline]),
    AlmacenamientoModule,
    CorreoModule,
    ProductosModule,
    ConfiguracionModule,
    EmpleadosModule,
    PedidosModule,
  ],
  controllers: [GestionSolicitudesController],
  providers: [
    SolicitudesNegocioService,
    VencimientoDeSolicitudesService,
    GestionSolicitudesService,
  ],
  exports: [SolicitudesNegocioService, VencimientoDeSolicitudesService],
})
export class SolicitudesNegocioModule {}
