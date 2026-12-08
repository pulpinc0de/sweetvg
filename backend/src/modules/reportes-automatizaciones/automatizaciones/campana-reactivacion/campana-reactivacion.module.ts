import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CorreoModule } from '../../../../integraciones/correo/correo.module';
import { PreciosModule } from '../../../inventario-catalogo/precios/precios.module';
import { ClientesModule } from '../../../clientes/clientes.module';
import { PedidosModule } from '../../../pedidos-produccion/pedidos/pedidos.module';
import { VentasModule } from '../../../punto-venta/ventas/ventas.module';
import { CampanaReactivacionController } from './campana-reactivacion.controller';
import { CampanaReactivacionService } from './campana-reactivacion.service';
import { CuponesService } from './cupones.service';
import { CampanaReactivacion } from './entities/campana-reactivacion.entity';
import { ClienteCampana } from './entities/cliente-campana.entity';
import { EjecucionCampana } from './entities/ejecucion-campana.entity';
import { ReglaCupon } from './entities/regla-cupon.entity';

/** MI-03: campaña de reactivación de clientes inactivos o que nunca compraron. */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      CampanaReactivacion,
      EjecucionCampana,
      ClienteCampana,
      ReglaCupon,
    ]),
    ClientesModule,
    VentasModule,
    PedidosModule,
    CorreoModule,
    PreciosModule,
  ],
  controllers: [CampanaReactivacionController],
  providers: [CampanaReactivacionService, CuponesService],
  exports: [CampanaReactivacionService, CuponesService],
})
export class CampanaReactivacionModule {}
