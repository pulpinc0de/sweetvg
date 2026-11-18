import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ConfirmarSolicitudDto } from './dto/confirmar-solicitud.dto';
import { EstimarCostoDto } from './dto/estimar-costo.dto';
import { RechazarSolicitudDto } from './dto/rechazar-solicitud.dto';
import {
  GestionSolicitudesService,
  type DetalleDeSolicitud,
  type PresupuestoVista,
  type ResumenDePendientes,
  type SolicitudConfirmada,
  type SolicitudPendiente,
} from './gestion-solicitudes.service';

/** "Solicitudes Pendientes": solo el personal del negocio (empleados y Administrador). */
@Controller('gestion-solicitudes')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class GestionSolicitudesController {
  constructor(private readonly gestion: GestionSolicitudesService) {}

  @Get()
  bandeja(): Promise<SolicitudPendiente[]> {
    return this.gestion.bandeja();
  }

  /** Cuántas esperan respuesta y cuándo vence la más urgente (menú e inicio del panel). */
  @Get('resumen')
  resumen(): Promise<ResumenDePendientes> {
    return this.gestion.resumenPendientes();
  }

  @Get(':id')
  detalle(@Param('id', ParseUUIDPipe) id: string): Promise<DetalleDeSolicitud> {
    return this.gestion.detalle(id);
  }

  /** El precio con la estimación que se está cargando, sin guardar nada. */
  @Post(':id/presupuesto')
  @HttpCode(200)
  presupuesto(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: EstimarCostoDto,
  ): Promise<PresupuestoVista> {
    return this.gestion.presupuesto(id, datos);
  }

  @Post(':id/confirmar')
  @HttpCode(200)
  confirmar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ConfirmarSolicitudDto,
  ): Promise<SolicitudConfirmada> {
    return this.gestion.confirmar(usuario.id, id, datos);
  }

  @Post(':id/rechazar')
  @HttpCode(200)
  rechazar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: RechazarSolicitudDto,
  ): Promise<{ correoEnviado: boolean }> {
    return this.gestion.rechazar(usuario.id, id, datos);
  }
}
