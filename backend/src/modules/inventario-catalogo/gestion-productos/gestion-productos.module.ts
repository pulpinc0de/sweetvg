import { Module } from '@nestjs/common';
import { AlmacenamientoModule } from '../../../integraciones/almacenamiento/almacenamiento.module';
import { PedidosModule } from '../../pedidos-produccion/pedidos/pedidos.module';
import { ConfiguracionModule } from '../../reportes-automatizaciones/configuracion/configuracion.module';
import { InsumosModule } from '../insumos/insumos.module';
import { PreciosModule } from '../precios/precios.module';
import { ProductosModule } from '../productos/productos.module';
import { RecetasModule } from '../recetas/recetas.module';
import { ActualizacionPreciosService } from './actualizacion-precios.service';
import { CategoriasController } from './categorias.controller';
import { CostosProductoService } from './costos-producto.service';
import { CubiertasService } from './cubiertas.service';
import { EstadoProductosService } from './estado-productos.service';
import { GestionProductosController } from './gestion-productos.controller';
import { GestionProductosService } from './gestion-productos.service';
import { ImagenesProductoService } from './imagenes-producto.service';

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
    PedidosModule,
    AlmacenamientoModule,
  ],
  // Categorías primero: si no, "productos/categorias" se tomaría como el id de un producto.
  controllers: [CategoriasController, GestionProductosController],
  providers: [
    GestionProductosService,
    CostosProductoService,
    CubiertasService,
    EstadoProductosService,
    ImagenesProductoService,
    ActualizacionPreciosService,
  ],
  exports: [CostosProductoService, ImagenesProductoService],
})
export class GestionProductosModule {}
