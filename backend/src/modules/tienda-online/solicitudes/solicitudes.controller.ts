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
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ConsultaHorariosDto } from './dto/consulta-horarios.dto';
import { CrearSolicitudDto } from './dto/crear-solicitud.dto';
import { EstimarSolicitudDto } from './dto/estimar-solicitud.dto';
import type {
  EstimacionVista,
  HorariosDeSolicitud,
  OpcionesDeSolicitud,
  SolicitudVista,
} from './dto/respuesta-solicitud.dto';
import { SolicitudesService } from './solicitudes.service';

/** Solicitudes de torta y mesa dulce: solo el cliente, y siempre las suyas. */
@Controller('solicitudes')
@Roles(NombreRol.Cliente)
export class SolicitudesController {
  constructor(private readonly solicitudes: SolicitudesService) {}

  @Get('opciones')
  opciones(): Promise<OpcionesDeSolicitud> {
    return this.solicitudes.opciones();
  }

  @Get('horarios-retiro')
  horariosDeRetiro(
    @Query() consulta: ConsultaHorariosDto,
  ): Promise<HorariosDeSolicitud> {
    return this.solicitudes.horariosDeRetiro(consulta.tipo);
  }

  /** Calcula el precio estimado sin guardar nada. */
  @Post('estimar')
  @HttpCode(200)
  estimar(@Body() datos: EstimarSolicitudDto): Promise<EstimacionVista> {
    return this.solicitudes.estimar(datos);
  }

  @Post()
  crear(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() datos: CrearSolicitudDto,
  ): Promise<SolicitudVista> {
    return this.solicitudes.crear(usuario.id, datos);
  }

  @Get()
  listar(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<SolicitudVista[]> {
    return this.solicitudes.listarPropias(usuario.id);
  }

  @Get(':id')
  ver(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SolicitudVista> {
    return this.solicitudes.verPropia(usuario.id, id);
  }
}
