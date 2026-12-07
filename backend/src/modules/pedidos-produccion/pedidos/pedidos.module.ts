import { CorreoModule } from '../../../integraciones/correo/correo.module';
import { EmpleadosModule } from '../../seguridad-acceso/empleados/empleados.module';
import { AvisoPedidoListoService } from './aviso-pedido-listo.service';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlmacenamientoModule } from '../../../integraciones/almacenamiento/almacenamiento.module';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { ProduccionModule } from '../produccion/produccion.module';
import { ConsultaPedidosService } from './consulta-pedidos.service';
import { GestionPedidosService } from './gestion-pedidos.service';
import { Pedido } from './entities/pedido.entity';
import { PedidosController } from './pedidos.controller';
import { PedidosService } from './pedidos.service';
import { InsumosModule } from '../../inventario-catalogo/insumos/insumos.module';
import { ProductosModule } from '../../inventario-catalogo/productos/productos.module';
import { RecetasModule } from '../../inventario-catalogo/recetas/recetas.module';
import { InsumosDelPedidoService } from './insumos-del-pedido.service';
import { VentasModule } from '../../punto-venta/ventas/ventas.module';
import { AgendaInicioService } from './agenda-inicio.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Pedido]),
    AlmacenamientoModule,
    ProduccionModule,
    ConfiguracionModule,
    // Para reservar los insumos de cada pedido según las recetas.
    InsumosModule,
    RecetasModule,
    ProductosModule,
    // Para avisarle al cliente que su pedido está listo.
    CorreoModule,
    EmpleadosModule,
    // Las compras online por retirar, para la agenda del inicio del panel.
    VentasModule,
  ],
  controllers: [PedidosController],
  providers: [
    PedidosService,
    ConsultaPedidosService,
    AgendaInicioService,
    GestionPedidosService,
    InsumosDelPedidoService,
    AvisoPedidoListoService,
  ],
  exports: [PedidosService, InsumosDelPedidoService],
})
export class PedidosModule {}
