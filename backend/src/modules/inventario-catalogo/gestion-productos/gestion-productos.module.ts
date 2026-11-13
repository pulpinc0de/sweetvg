import { Module } from '@nestjs/common';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { InsumosModule } from '../insumos/insumos.module';
import { PreciosModule } from '../precios/precios.module';
import { ProductosModule } from '../productos/productos.module';
import { RecetasModule } from '../recetas/recetas.module';
import { CostosProductoService } from './costos-producto.service';
import { CubiertasService } from './cubiertas.service';
import { GestionProductosController } from './gestion-productos.controller';
import { GestionProductosService } from './gestion-productos.service';

/**
 * La gestión del catálogo (Registrar, Buscar y Modificar Producto) va en un módulo aparte del de
 * productos: necesita insumos, recetas y precios, y el módulo de productos lo usan muchos otros
 * (pedidos, ventas, tienda) que no deben cargar con todo eso.
 */
@Module({
  imports: [
    ProductosModule,
    RecetasModule,
    PreciosModule,
    InsumosModule,
    ConfiguracionModule,
  ],
  controllers: [GestionProductosController],
  providers: [GestionProductosService, CostosProductoService, CubiertasService],
  exports: [CostosProductoService],
})
export class GestionProductosModule {}
