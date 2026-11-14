import { Module } from '@nestjs/common';
import { AlmacenamientoModule } from '../../../integraciones/almacenamiento/almacenamiento.module';
import { ExcelModule } from '../../../integraciones/excel/excel.module';
import { PdfModule } from '../../../integraciones/pdf/pdf.module';
import { ClientesModule } from '../../clientes/clientes.module';
import { InsumosModule } from '../../inventario-catalogo/insumos/insumos.module';
import { PreciosModule } from '../../inventario-catalogo/precios/precios.module';
import { ProductosModule } from '../../inventario-catalogo/productos/productos.module';
import { ProveedoresModule } from '../../inventario-catalogo/proveedores/proveedores.module';
import { PedidosModule } from '../../pedidos-produccion/pedidos/pedidos.module';
import { VentasModule } from '../../punto-venta/ventas/ventas.module';
import { CampanaReactivacionModule } from '../automatizaciones/campana-reactivacion/campana-reactivacion.module';
import { ConfiguracionModule } from '../configuracion/configuracion.module';
import { ReporteCampanaService } from './reporte-campana.service';
import { ReporteCapacidadService } from './reporte-capacidad.service';
import { ReporteRentabilidadService } from './reporte-rentabilidad.service';
import { ReporteStockService } from './reporte-stock.service';
import { ReporteVentasService } from './reporte-ventas.service';
import { ReportesController } from './reportes.controller';

/** Los reportes leen los datos de cada módulo a través de su servicio; no tienen tablas propias. */
@Module({
  imports: [
    VentasModule,
    PedidosModule,
    ProductosModule,
    ClientesModule,
    InsumosModule,
    PreciosModule,
    ProveedoresModule,
    ConfiguracionModule,
    CampanaReactivacionModule,
    AlmacenamientoModule,
    PdfModule,
    ExcelModule,
  ],
  controllers: [ReportesController],
  providers: [
    ReporteVentasService,
    ReporteCapacidadService,
    ReporteStockService,
    ReporteRentabilidadService,
    ReporteCampanaService,
  ],
})
export class ReportesModule {}
