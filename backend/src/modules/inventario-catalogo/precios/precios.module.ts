import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HistorialPrecioInsumo } from './entities/historial-precio-insumo.entity';
import { HistorialPrecioProducto } from './entities/historial-precio-producto.entity';
import { PreciosService } from './precios.service';

/** Dueño del historial de precios de insumos y productos. No depende de ningún otro módulo. */
@Module({
  imports: [
    TypeOrmModule.forFeature([HistorialPrecioInsumo, HistorialPrecioProducto]),
  ],
  providers: [PreciosService],
  exports: [PreciosService],
})
export class PreciosModule {}
