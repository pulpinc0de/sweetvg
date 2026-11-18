import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriasService } from './categorias.service';
import { CategoriaProducto } from './entities/categoria-producto.entity';
import { ComponenteProducto } from './entities/componente-producto.entity';
import { ModalidadProducto } from './entities/modalidad-producto.entity';
import { Producto } from './entities/producto.entity';
import { ProductosService } from './productos.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CategoriaProducto,
      Producto,
      ModalidadProducto,
      ComponenteProducto,
    ]),
  ],
  providers: [ProductosService, CategoriasService],
  exports: [ProductosService, CategoriasService],
})
export class ProductosModule {}
