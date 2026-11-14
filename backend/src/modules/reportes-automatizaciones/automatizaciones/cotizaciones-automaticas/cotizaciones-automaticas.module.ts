import { Module } from '@nestjs/common';
import { AlmacenamientoModule } from '../../../../integraciones/almacenamiento/almacenamiento.module';
import { CorreoModule } from '../../../../integraciones/correo/correo.module';
import { PdfModule } from '../../../../integraciones/pdf/pdf.module';
import { InsumosModule } from '../../../inventario-catalogo/insumos/insumos.module';
import { ProveedoresModule } from '../../../inventario-catalogo/proveedores/proveedores.module';
import { EmpleadosModule } from '../../../seguridad-acceso/empleados/empleados.module';
import { ConfiguracionModule } from '../../configuracion/configuracion.module';
import { CotizacionesAutomaticasService } from './cotizaciones-automaticas.service';

/** MI-02: se suscribe al aviso de stock bajo de los insumos y pide cotización a los proveedores. */
@Module({
  imports: [
    InsumosModule,
    ProveedoresModule,
    ConfiguracionModule,
    EmpleadosModule,
    PdfModule,
    CorreoModule,
    AlmacenamientoModule,
  ],
  providers: [CotizacionesAutomaticasService],
})
export class CotizacionesAutomaticasModule {}
