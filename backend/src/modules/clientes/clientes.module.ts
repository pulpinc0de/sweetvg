import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PedidosModule } from '../pedidos-produccion/pedidos/pedidos.module';
import { VentasModule } from '../punto-venta/ventas/ventas.module';
import { EmpleadosModule } from '../seguridad-acceso/empleados/empleados.module';
import { ClientesController } from './clientes.controller';
import { ClientesService } from './clientes.service';
import { Cliente } from './entities/cliente.entity';
import { GestionClientesService } from './gestion-clientes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Cliente]),
    EmpleadosModule,
    PedidosModule,
    VentasModule,
  ],
  controllers: [ClientesController],
  providers: [ClientesService, GestionClientesService],
  exports: [ClientesService],
})
export class ClientesModule {}
