import { Module } from '@nestjs/common';
import { ExcelModule } from '../../../integraciones/excel/excel.module';
import { PdfModule } from '../../../integraciones/pdf/pdf.module';
import { ClientesModule } from '../../clientes/clientes.module';
import { ProductosModule } from '../../inventario-catalogo/productos/productos.module';
import { PedidosModule } from '../../pedidos-produccion/pedidos/pedidos.module';
import { VentasModule } from '../../punto-venta/ventas/ventas.module';
import { ReporteVentasService } from './reporte-ventas.service';
import { ReportesController } from './reportes.controller';

/** Los reportes leen los datos de cada módulo a través de su servicio; no tienen tablas propias. */
@Module({
  imports: [
    VentasModule,
    PedidosModule,
    ProductosModule,
    ClientesModule,
    PdfModule,
    ExcelModule,
  ],
  controllers: [ReportesController],
  providers: [ReporteVentasService],
})
export class ReportesModule {}
