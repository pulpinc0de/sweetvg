import { RondasCotizacionDatosService } from './rondas-cotizacion-datos.service';
import { RondaCotizacion } from './entities/ronda-cotizacion.entity';
import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InsumosModule } from '../insumos/insumos.module';
import { DetalleSdc } from './entities/detalle-sdc.entity';
import { Proveedor } from './entities/proveedor.entity';
import { SolicitudCotizacion } from './entities/solicitud-cotizacion.entity';
import { GestionProveedoresService } from './gestion-proveedores.service';
import { ProveedoresController } from './proveedores.controller';
import { ProveedoresService } from './proveedores.service';
import { SolicitudesCotizacionService } from './solicitudes-cotizacion.service';

/**
 * Proveedores e insumos se necesitan mutuamente: un insumo elige su proveedor principal, y un
 * proveedor no se da de baja mientras sea el principal de un insumo activo. Los servicios no se
 * cruzan (cada uno usa el servicio de datos del otro), solo los módulos: de ahí el `forwardRef`.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Proveedor,
      SolicitudCotizacion,
      DetalleSdc,
      RondaCotizacion,
    ]),
    forwardRef(() => InsumosModule),
  ],
  controllers: [ProveedoresController],
  providers: [
    ProveedoresService,
    GestionProveedoresService,
    SolicitudesCotizacionService,
    RondasCotizacionDatosService,
  ],
  exports: [
    ProveedoresService,
    SolicitudesCotizacionService,
    RondasCotizacionDatosService,
  ],
})
export class ProveedoresModule {}
