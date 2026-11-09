import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import type { Pagina } from '../../../common/utils/paginacion';
import { BuscarEmpleadosDto } from './dto/buscar-empleados.dto';
import { CrearEmpleadoDto } from './dto/crear-empleado.dto';
import { DesactivarEmpleadoDto } from './dto/desactivar-empleado.dto';
import { ModificarEmpleadoDto } from './dto/modificar-empleado.dto';
import type {
  EmpleadoFicha,
  EmpleadoResumen,
} from './dto/respuesta-empleado.dto';
import { EmpleadosService } from './empleados.service';
import { NombreRol } from './entities/rol.entity';

/** Gestión de usuarios internos: solo el Administrador. */
@Controller('empleados')
@Roles(NombreRol.Administrador)
export class EmpleadosController {
  constructor(private readonly empleados: EmpleadosService) {}

  @Post()
  registrar(@Body() datos: CrearEmpleadoDto): Promise<EmpleadoFicha> {
    return this.empleados.registrar(datos);
  }

  @Get()
  buscar(
    @Query() filtros: BuscarEmpleadosDto,
  ): Promise<Pagina<EmpleadoResumen>> {
    return this.empleados.buscar(filtros);
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string): Promise<EmpleadoFicha> {
    return this.empleados.obtener(id);
  }

  @Patch(':id')
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() cambios: ModificarEmpleadoDto,
  ): Promise<EmpleadoFicha> {
    return this.empleados.modificar(id, cambios);
  }

  @HttpCode(200)
  @Post(':id/desactivar')
  desactivar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _confirmacion: DesactivarEmpleadoDto,
  ): Promise<EmpleadoFicha> {
    return this.empleados.desactivar(id);
  }

  @HttpCode(200)
  @Post(':id/reactivar')
  reactivar(@Param('id', ParseUUIDPipe) id: string): Promise<EmpleadoFicha> {
    return this.empleados.reactivar(id);
  }
}
