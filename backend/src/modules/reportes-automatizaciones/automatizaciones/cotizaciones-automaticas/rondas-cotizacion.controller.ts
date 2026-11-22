import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../../../../common/decorators/roles.decorator';
import {
  LIMITE_POR_DEFECTO,
  type Pagina,
} from '../../../../common/utils/paginacion';
import { NombreRol } from '../../../seguridad-acceso/empleados/entities/rol.entity';
import { CalificarEncargoDto } from './dto/calificar-encargo.dto';
import { ListarRondasDto } from './dto/listar-rondas.dto';
import type { RondaDetalle, RondaResumen } from './dto/respuesta-rondas.dto';
import { RondasCotizacionService } from './rondas-cotizacion.service';

/** Las cotizaciones a proveedores, para el Administrador: comparar, cerrar, encargar y calificar. */
@Controller('cotizaciones')
@Roles(NombreRol.Administrador)
export class RondasCotizacionController {
  constructor(private readonly rondas: RondasCotizacionService) {}

  @Get('rondas')
  listar(@Query() filtros: ListarRondasDto): Promise<Pagina<RondaResumen>> {
    return this.rondas.listar(
      filtros.pagina ?? 1,
      filtros.limite ?? LIMITE_POR_DEFECTO,
    );
  }

  @Get('rondas/:id')
  detalle(@Param('id', ParseUUIDPipe) id: string): Promise<RondaDetalle> {
    return this.rondas.detalle(id);
  }

  /** Cierra la ronda antes de que venza el plazo y reparte lo que se cotizó. */
  @Post('rondas/:id/cerrar')
  @HttpCode(200)
  cerrar(@Param('id', ParseUUIDPipe) id: string): Promise<RondaDetalle> {
    return this.rondas.cerrar(id);
  }

  /** Le encarga a cada proveedor que ganó lo que se le adjudicó, por correo. */
  @Post('rondas/:id/encargar')
  @HttpCode(200)
  encargar(@Param('id', ParseUUIDPipe) id: string): Promise<RondaDetalle> {
    return this.rondas.encargar(id);
  }

  /** Le manda al proveedor un enlace nuevo (el anterior deja de servir), con un plazo nuevo. */
  @Post('solicitudes/:id/reenviar-enlace')
  @HttpCode(200)
  reenviarEnlace(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RondaDetalle> {
    return this.rondas.reenviarEnlace(id);
  }

  /** Califica el encargo: velocidad de despacho, precio y calidad. */
  @Post('solicitudes/:id/calificar')
  @HttpCode(200)
  calificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: CalificarEncargoDto,
  ): Promise<RondaDetalle> {
    return this.rondas.calificar(id, datos);
  }
}
