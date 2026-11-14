import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Publico } from '../../../common/decorators/publico.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { RegistrarPeriodoNoLaborableDto } from './dto/registrar-periodo-no-laborable.dto';
import type {
  PeriodoCerrado,
  PeriodoNoLaborableVista,
  PeriodoRegistrado,
} from './dto/respuesta-periodo-no-laborable.dto';
import { PeriodosNoLaborablesService } from './periodos-no-laborables.service';

/** Períodos no laborables: los administra el Administrador; la tienda ve solo las fechas. */
@Controller('periodos-no-laborables')
export class PeriodosNoLaborablesController {
  constructor(private readonly periodos: PeriodosNoLaborablesService) {}

  @Get()
  @Roles(NombreRol.Administrador)
  listar(): Promise<PeriodoNoLaborableVista[]> {
    return this.periodos.listar();
  }

  /** Para el aviso de la tienda: cualquiera lo puede ver. */
  @Get('proximos')
  @Publico()
  proximos(): Promise<PeriodoCerrado[]> {
    return this.periodos.proximos();
  }

  @Post()
  @Roles(NombreRol.Administrador)
  registrar(
    @Body() datos: RegistrarPeriodoNoLaborableDto,
  ): Promise<PeriodoRegistrado> {
    return this.periodos.registrar(datos);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(NombreRol.Administrador)
  eliminar(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.periodos.eliminar(id);
  }
}
