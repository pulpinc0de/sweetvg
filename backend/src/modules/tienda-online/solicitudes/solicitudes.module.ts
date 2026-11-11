import { Module } from '@nestjs/common';
import { ClientesModule } from '../../clientes/clientes.module';
import { ProductosModule } from '../../inventario-catalogo/productos/productos.module';
import { SolicitudesNegocioModule } from '../../pedidos-produccion/solicitudes-negocio/solicitudes-negocio.module';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { EmpleadosModule } from '../../seguridad-acceso/empleados/empleados.module';
import { SolicitudesController } from './solicitudes.controller';
import { SolicitudesService } from './solicitudes.service';

@Module({
  imports: [
    ClientesModule,
    EmpleadosModule,
    ProductosModule,
    ConfiguracionModule,
    SolicitudesNegocioModule,
  ],
  controllers: [SolicitudesController],
  providers: [SolicitudesService],
})
export class SolicitudesModule {}
