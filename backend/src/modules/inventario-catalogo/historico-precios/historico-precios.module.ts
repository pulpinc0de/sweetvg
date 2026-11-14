import { Module } from '@nestjs/common';
import { EmpleadosModule } from '../../seguridad-acceso/empleados/empleados.module';
import { InsumosModule } from '../insumos/insumos.module';
import { PreciosModule } from '../precios/precios.module';
import { ProductosModule } from '../productos/productos.module';
import { HistoricoPreciosController } from './historico-precios.controller';
import { HistoricoPreciosService } from './historico-precios.service';

/**
 * Consulta del historial de precios. Va aparte de `precios/` porque necesita a insumos y productos,
 * que a su vez dependen de `precios/`: así no hay dependencias en círculo.
 */
@Module({
  imports: [PreciosModule, InsumosModule, ProductosModule, EmpleadosModule],
  controllers: [HistoricoPreciosController],
  providers: [HistoricoPreciosService],
})
export class HistoricoPreciosModule {}
