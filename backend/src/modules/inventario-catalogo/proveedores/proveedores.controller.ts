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
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { BuscarProveedoresDto } from './dto/buscar-proveedores.dto';
import { DarDeBajaProveedorDto } from './dto/dar-de-baja-proveedor.dto';
import { ModificarProveedorDto } from './dto/modificar-proveedor.dto';
import { RegistrarProveedorDto } from './dto/registrar-proveedor.dto';
import type {
  ProveedorFicha,
  ProveedorResumen,
} from './dto/respuesta-proveedor.dto';
import { GestionProveedoresService } from './gestion-proveedores.service';

/**
 * Proveedores del negocio. El Empleado puede buscarlos y consultarlos (los necesita para registrar
 * la entrada de un lote); darlos de alta, modificarlos y darlos de baja es del Administrador.
 */
@Controller('proveedores')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class ProveedoresController {
  constructor(private readonly gestion: GestionProveedoresService) {}

  @Post()
  @Roles(NombreRol.Administrador)
  registrar(@Body() datos: RegistrarProveedorDto): Promise<ProveedorFicha> {
    return this.gestion.registrar(datos);
  }

  @Get()
  buscar(
    @Query() filtros: BuscarProveedoresDto,
  ): Promise<Pagina<ProveedorResumen>> {
    return this.gestion.buscar(filtros);
  }

  @Get(':id')
  ficha(@Param('id', ParseUUIDPipe) id: string): Promise<ProveedorFicha> {
    return this.gestion.ficha(id);
  }

  @Patch(':id')
  @Roles(NombreRol.Administrador)
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ModificarProveedorDto,
  ): Promise<ProveedorFicha> {
    return this.gestion.modificar(id, datos);
  }

  @HttpCode(200)
  @Post(':id/dar-de-baja')
  @Roles(NombreRol.Administrador)
  darDeBaja(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _confirmacion: DarDeBajaProveedorDto,
  ): Promise<ProveedorFicha> {
    return this.gestion.darDeBaja(id);
  }

  @HttpCode(200)
  @Post(':id/reactivar')
  @Roles(NombreRol.Administrador)
  reactivar(@Param('id', ParseUUIDPipe) id: string): Promise<ProveedorFicha> {
    return this.gestion.reactivar(id);
  }
}
