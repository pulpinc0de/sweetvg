import { Controller, Get, Query, StreamableFile } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ConsultarReporteVentasDto } from './dto/consultar-reporte-ventas.dto';
import type { ReporteVentas } from './dto/respuesta-reporte-ventas.dto';
import { ReporteVentasService } from './reporte-ventas.service';

const TIPO_EXCEL =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Reportes del negocio: solo el Administrador. */
@Controller('reportes')
@Roles(NombreRol.Administrador)
export class ReportesController {
  constructor(
    private readonly ventas: ReporteVentasService,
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

  @Get('ventas')
  reporteVentas(
    @Query() filtros: ConsultarReporteVentasDto,
  ): Promise<ReporteVentas> {
    return this.ventas.generar(filtros);
  }

  @Get('ventas/pdf')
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
  async ventasExcel(
    @Query() filtros: ConsultarReporteVentasDto,
  ): Promise<StreamableFile> {
    const { archivo, nombre } = await this.ventas.excelDelReporte(filtros);
    return new StreamableFile(archivo, {
      type: TIPO_EXCEL,
      disposition: `attachment; filename="${nombre}"`,
    });
  }
}
