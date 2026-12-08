import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { AuditoriaService } from './auditoria.service';
import { ConsultarAuditoriaDto } from './dto/consultar-auditoria.dto';
import type {
  DetalleDeAccion,
  ListadoAuditoria,
  OpcionesAuditoria,
} from './dto/respuesta-auditoria.dto';

/** Consultar Auditoría: solo el Administrador, y solo lectura (no hay forma de modificarla). */
@Controller('auditoria')
@Roles(NombreRol.Administrador)
export class AuditoriaController {
  constructor(private readonly auditoria: AuditoriaService) {}

  @Get()
  consultar(
    @Query() filtros: ConsultarAuditoriaDto,
  ): Promise<ListadoAuditoria> {
    return this.auditoria.consultar(filtros);
  }

  @Get('opciones')
  opciones(): Promise<OpcionesAuditoria> {
    return this.auditoria.opciones();
  }

  @Get(':id')
  detalle(@Param('id', ParseUUIDPipe) id: string): Promise<DetalleDeAccion> {
    return this.auditoria.detalle(id);
  }
}
