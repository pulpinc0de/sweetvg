import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Patch,
  Query,
} from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import type { Pagina } from '../../common/utils/paginacion';
import { NombreRol } from '../seguridad-acceso/empleados/entities/rol.entity';
import { BuscarClientesDto } from './dto/buscar-clientes.dto';
import { CoincidenciasClienteDto } from './dto/coincidencias-cliente.dto';
import { DarDeBajaClienteDto } from './dto/dar-de-baja-cliente.dto';
import { ModificarClienteDto } from './dto/modificar-cliente.dto';
import { RegistrarClientePresencialDto } from './dto/registrar-cliente.dto';
import type {
  ClienteFicha,
  ClienteResumen,
  MovimientoDeCliente,
} from './dto/respuesta-cliente.dto';
import { GestionClientesService } from './gestion-clientes.service';

/** Los clientes, para el personal del negocio. La baja y la reactivación son solo del Administrador. */
@Controller('clientes')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class ClientesController {
  constructor(private readonly gestion: GestionClientesService) {}

  @Post()
  registrar(
    @Body() datos: RegistrarClientePresencialDto,
  ): Promise<ClienteFicha> {
    return this.gestion.registrar(datos);
  }

  @Get()
  buscar(@Query() filtros: BuscarClientesDto): Promise<Pagina<ClienteResumen>> {
    return this.gestion.buscar(filtros);
  }

  /** Los clientes con el mismo nombre y apellido, antes de registrar uno nuevo. */
  @Get('coincidencias')
  coincidencias(
    @Query() datos: CoincidenciasClienteDto,
  ): Promise<ClienteFicha[]> {
    return this.gestion.coincidencias(datos.nombre, datos.apellido);
  }

  @Get(':id')
  ficha(@Param('id', ParseUUIDPipe) id: string): Promise<ClienteFicha> {
    return this.gestion.ficha(id);
  }

  @Get(':id/historial')
  historial(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MovimientoDeCliente[]> {
    return this.gestion.historial(id);
  }

  @Patch(':id')
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ModificarClienteDto,
  ): Promise<ClienteFicha> {
    return this.gestion.modificar(id, datos);
  }

  @HttpCode(200)
  @Post(':id/dar-de-baja')
  @Roles(NombreRol.Administrador)
  darDeBaja(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _confirmacion: DarDeBajaClienteDto,
  ): Promise<ClienteFicha> {
    return this.gestion.darDeBaja(id);
  }

  @HttpCode(200)
  @Post(':id/reactivar')
  @Roles(NombreRol.Administrador)
  reactivar(@Param('id', ParseUUIDPipe) id: string): Promise<ClienteFicha> {
    return this.gestion.reactivar(id);
  }
}
