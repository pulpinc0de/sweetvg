import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProveedoresModule } from '../proveedores/proveedores.module';
import { Insumo } from './entities/insumo.entity';
import { UnidadMedida } from './entities/unidad-medida.entity';
import { GestionInsumosService } from './gestion-insumos.service';
import { InsumosController } from './insumos.controller';
import { InsumosService } from './insumos.service';

/** Ver en `ProveedoresModule` por qué los dos módulos se importan con `forwardRef`. */
@Module({
  imports: [
    TypeOrmModule.forFeature([Insumo, UnidadMedida]),
    forwardRef(() => ProveedoresModule),
  ],
  controllers: [InsumosController],
  providers: [InsumosService, GestionInsumosService],
  exports: [InsumosService],
})
export class InsumosModule {}
