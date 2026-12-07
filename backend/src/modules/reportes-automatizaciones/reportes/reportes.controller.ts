import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ConsultaAuditada } from '../../../common/decorators/consulta-auditada.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ConsultarReporteCampanaDto } from './dto/consultar-reporte-campana.dto';
import { ConsultarReporteCapacidadDto } from './dto/consultar-reporte-capacidad.dto';
import {
  ConsultarHistorialCotizacionesDto,
  ConsultarReporteStockDto,
} from './dto/consultar-reporte-stock.dto';
import { ConsultarEvolucionRentabilidadDto } from './dto/consultar-evolucion-rentabilidad.dto';
import type { EvolucionRentabilidad } from './dto/respuesta-evolucion-rentabilidad.dto';
import { ConsultarReporteRentabilidadDto } from './dto/consultar-reporte-rentabilidad.dto';
import { ConsultarReporteVentasDto } from './dto/consultar-reporte-ventas.dto';
import type {
  OpcionProducto,
  ReporteRentabilidad,
} from './dto/respuesta-reporte-rentabilidad.dto';
import type { ReporteCampana } from './dto/respuesta-reporte-campana.dto';
import type { ReporteCapacidad } from './dto/respuesta-reporte-capacidad.dto';
import type {
  DetalleSolicitudCotizacion,
  HistorialCotizaciones,
  OpcionProveedor,
  ReporteStock,
} from './dto/respuesta-reporte-stock.dto';
import type { ReporteVentas } from './dto/respuesta-reporte-ventas.dto';
import type { VentasDelInicio } from './dto/respuesta-ventas-inicio.dto';
import { ReporteCampanaService } from './reporte-campana.service';
import { ReporteCapacidadService } from './reporte-capacidad.service';
import { ReporteRentabilidadService } from './reporte-rentabilidad.service';
import { ReporteStockService } from './reporte-stock.service';
import { ReporteVentasService } from './reporte-ventas.service';

const TIPO_PDF = 'application/pdf';
const TIPO_EXCEL =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Un archivo para descargar con su nombre. */
function descarga(
  { archivo, nombre }: { archivo: Buffer; nombre: string },
  type: string,
): StreamableFile {
  return new StreamableFile(archivo, {
    type,
    disposition: `attachment; filename="${nombre}"`,
  });
}

/** Reportes del negocio: solo el Administrador. */
@Controller('reportes')
@Roles(NombreRol.Administrador)
export class ReportesController {
  constructor(
    private readonly ventas: ReporteVentasService,
    private readonly capacidad: ReporteCapacidadService,
    private readonly stockYCotizaciones: ReporteStockService,
    private readonly rentabilidad: ReporteRentabilidadService,
    private readonly efectividad: ReporteCampanaService,
    private readonly productos: ProductosService,
  ) {}

  /** Las categorías, para el filtro de los reportes. */
  @Get('categorias')
  async categorias(): Promise<{ id: string; nombre: string }[]> {
    return (await this.productos.listarCategorias()).map(({ id, nombre }) => ({
      id,
      nombre,
    }));
  }

  /** Para el inicio del panel. No se audita: se pide cada vez que se abre el panel. */
  @Get('resumen-inicio')
  ventasDelInicio(): Promise<VentasDelInicio> {
    return this.ventas.resumenDelInicio();
  }

  @Get('ventas')
  @ConsultaAuditada('Reporte de ventas')
  reporteVentas(
    @Query() filtros: ConsultarReporteVentasDto,
  ): Promise<ReporteVentas> {
    return this.ventas.generar(filtros);
  }

  @Get('ventas/pdf')
  @ConsultaAuditada('Reporte de ventas')
  async ventasPdf(
    @Query() filtros: ConsultarReporteVentasDto,
  ): Promise<StreamableFile> {
    const { archivo, nombre } = await this.ventas.pdfDelReporte(filtros);
    return new StreamableFile(archivo, {
      type: 'application/pdf',
      disposition: `attachment; filename="${nombre}"`,
    });
  }

  @Get('ventas/excel')
  @ConsultaAuditada('Reporte de ventas')
  async ventasExcel(
    @Query() filtros: ConsultarReporteVentasDto,
  ): Promise<StreamableFile> {
    const { archivo, nombre } = await this.ventas.excelDelReporte(filtros);
    return new StreamableFile(archivo, {
      type: TIPO_EXCEL,
      disposition: `attachment; filename="${nombre}"`,
    });
  }

  @Get('pedidos-capacidad')
  @ConsultaAuditada('Reporte de estado de pedidos y capacidad')
  reporteCapacidad(
    @Query() filtros: ConsultarReporteCapacidadDto,
  ): Promise<ReporteCapacidad> {
    return this.capacidad.generar(filtros);
  }

  @Get('pedidos-capacidad/pdf')
  @ConsultaAuditada('Reporte de estado de pedidos y capacidad')
  async capacidadPdf(
    @Query() filtros: ConsultarReporteCapacidadDto,
  ): Promise<StreamableFile> {
    return descarga(await this.capacidad.pdfDelReporte(filtros), TIPO_PDF);
  }

  /** Los proveedores, para los filtros del reporte de stock y del historial. */
  @Get('proveedores')
  proveedores(): Promise<OpcionProveedor[]> {
    return this.stockYCotizaciones.opcionesDeProveedor();
  }

  @Get('stock-insumos')
  @ConsultaAuditada('Reporte de stock de insumos')
  reporteStock(
    @Query() filtros: ConsultarReporteStockDto,
  ): Promise<ReporteStock> {
    return this.stockYCotizaciones.stock(filtros);
  }

  @Get('stock-insumos/pdf')
  @ConsultaAuditada('Reporte de stock de insumos')
  async stockPdf(
    @Query() filtros: ConsultarReporteStockDto,
  ): Promise<StreamableFile> {
    return descarga(
      await this.stockYCotizaciones.pdfDelStock(filtros),
      TIPO_PDF,
    );
  }

  @Get('stock-insumos/excel')
  @ConsultaAuditada('Reporte de stock de insumos')
  async stockExcel(
    @Query() filtros: ConsultarReporteStockDto,
  ): Promise<StreamableFile> {
    return descarga(
      await this.stockYCotizaciones.excelDelStock(filtros),
      TIPO_EXCEL,
    );
  }

  @Get('solicitudes-cotizacion')
  @ConsultaAuditada('Historial de solicitudes de cotización')
  historialCotizaciones(
    @Query() filtros: ConsultarHistorialCotizacionesDto,
  ): Promise<HistorialCotizaciones> {
    return this.stockYCotizaciones.historial(filtros);
  }

  @Get('solicitudes-cotizacion/pdf')
  @ConsultaAuditada('Historial de solicitudes de cotización')
  async historialPdf(
    @Query() filtros: ConsultarHistorialCotizacionesDto,
  ): Promise<StreamableFile> {
    return descarga(
      await this.stockYCotizaciones.pdfDelHistorial(filtros),
      TIPO_PDF,
    );
  }

  @Get('solicitudes-cotizacion/excel')
  @ConsultaAuditada('Historial de solicitudes de cotización')
  async historialExcel(
    @Query() filtros: ConsultarHistorialCotizacionesDto,
  ): Promise<StreamableFile> {
    return descarga(
      await this.stockYCotizaciones.excelDelHistorial(filtros),
      TIPO_EXCEL,
    );
  }

  @Get('solicitudes-cotizacion/:id')
  detalleCotizacion(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DetalleSolicitudCotizacion> {
    return this.stockYCotizaciones.detalle(id);
  }

  /** Los productos, para el filtro del reporte de rentabilidad. */
  @Get('productos')
  opcionesDeProducto(): Promise<OpcionProducto[]> {
    return this.rentabilidad.opcionesDeProducto();
  }

  @Get('rentabilidad')
  @ConsultaAuditada('Reporte de rentabilidad')
  reporteRentabilidad(
    @Query() filtros: ConsultarReporteRentabilidadDto,
  ): Promise<ReporteRentabilidad> {
    return this.rentabilidad.generar(filtros);
  }

  @Get('rentabilidad/mensual')
  @ConsultaAuditada('Reporte de rentabilidad')
  rentabilidadMensual(
    @Query() filtros: ConsultarEvolucionRentabilidadDto,
  ): Promise<EvolucionRentabilidad> {
    return this.rentabilidad.evolucionMensual(
      filtros.meses,
      undefined,
      filtros.parte,
    );
  }

  @Get('rentabilidad/pdf')
  @ConsultaAuditada('Reporte de rentabilidad')
  async rentabilidadPdf(
    @Query() filtros: ConsultarReporteRentabilidadDto,
  ): Promise<StreamableFile> {
    return descarga(await this.rentabilidad.pdfDelReporte(filtros), TIPO_PDF);
  }

  @Get('rentabilidad/excel')
  @ConsultaAuditada('Reporte de rentabilidad')
  async rentabilidadExcel(
    @Query() filtros: ConsultarReporteRentabilidadDto,
  ): Promise<StreamableFile> {
    return descarga(
      await this.rentabilidad.excelDelReporte(filtros),
      TIPO_EXCEL,
    );
  }

  @Get('campana-reactivacion')
  @ConsultaAuditada('Reporte de efectividad de la campaña')
  reporteCampana(
    @Query() filtros: ConsultarReporteCampanaDto,
  ): Promise<ReporteCampana> {
    return this.efectividad.generar(filtros);
  }

  @Get('campana-reactivacion/pdf')
  @ConsultaAuditada('Reporte de efectividad de la campaña')
  async campanaPdf(
    @Query() filtros: ConsultarReporteCampanaDto,
  ): Promise<StreamableFile> {
    return descarga(await this.efectividad.pdfDelReporte(filtros), TIPO_PDF);
  }

  @Get('campana-reactivacion/excel')
  @ConsultaAuditada('Reporte de efectividad de la campaña')
  async campanaExcel(
    @Query() filtros: ConsultarReporteCampanaDto,
  ): Promise<StreamableFile> {
    return descarga(
      await this.efectividad.excelDelReporte(filtros),
      TIPO_EXCEL,
    );
  }
}
