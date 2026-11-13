import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InsumosModule } from '../insumos/insumos.module';
import { Proveedor } from './entities/proveedor.entity';
import { GestionProveedoresService } from './gestion-proveedores.service';
import { ProveedoresController } from './proveedores.controller';
import { ProveedoresService } from './proveedores.service';

/**
 * Proveedores e insumos se necesitan mutuamente: un insumo elige su proveedor principal, y un
 * proveedor no se da de baja mientras sea el principal de un insumo activo. Los servicios no se
 * cruzan (cada uno usa el servicio de datos del otro), solo los módulos: de ahí el `forwardRef`.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Proveedor]),
    forwardRef(() => InsumosModule),
  ],
  controllers: [ProveedoresController],
  providers: [ProveedoresService, GestionProveedoresService],
  exports: [ProveedoresService],
})
export class ProveedoresModule {}
