import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DetalleReceta } from './entities/detalle-receta.entity';
import { EscalaReceta } from './entities/escala-receta.entity';
import { Receta } from './entities/receta.entity';
import { RecetasService } from './recetas.service';

/** Dueño de las recetas. No depende de ningún otro módulo: productos e insumos lo usan a él. */
@Module({
  imports: [TypeOrmModule.forFeature([Receta, EscalaReceta, DetalleReceta])],
  providers: [RecetasService],
  exports: [RecetasService],
})
export class RecetasModule {}
