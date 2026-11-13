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
import { BuscarInsumosDto } from './dto/buscar-insumos.dto';
import { ConfigurarUmbralesDto } from './dto/configurar-umbrales.dto';
import { DarDeBajaInsumoDto } from './dto/dar-de-baja-insumo.dto';
import { ModificarInsumoDto } from './dto/modificar-insumo.dto';
import { RegistrarInsumoDto } from './dto/registrar-insumo.dto';
import type {
  InsumoFicha,
  InsumoReactivado,
  InsumoResumen,
  UnidadMedidaOpcion,
} from './dto/respuesta-insumo.dto';
import { GestionInsumosService } from './gestion-insumos.service';

/**
 * Insumos del depósito. El Empleado los busca y consulta; darlos de alta, modificarlos, darlos de
 * baja, reactivarlos y configurar sus umbrales es del Administrador.
 */
@Controller('insumos')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class InsumosController {
  constructor(private readonly gestion: GestionInsumosService) {}

  @Get('unidades-medida')
  unidades(): Promise<UnidadMedidaOpcion[]> {
    return this.gestion.unidades();
  }

  @Post()
  @Roles(NombreRol.Administrador)
  registrar(@Body() datos: RegistrarInsumoDto): Promise<InsumoFicha> {
    return this.gestion.registrar(datos);
  }

  @Get()
  buscar(@Query() filtros: BuscarInsumosDto): Promise<Pagina<InsumoResumen>> {
    return this.gestion.buscar(filtros);
  }

  @Get(':id')
  ficha(@Param('id', ParseUUIDPipe) id: string): Promise<InsumoFicha> {
    return this.gestion.ficha(id);
  }

  @Patch(':id')
  @Roles(NombreRol.Administrador)
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ModificarInsumoDto,
  ): Promise<InsumoFicha> {
    return this.gestion.modificar(id, datos);
  }

  @Patch(':id/umbrales')
  @Roles(NombreRol.Administrador)
  configurarUmbrales(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ConfigurarUmbralesDto,
  ): Promise<InsumoFicha> {
    return this.gestion.configurarUmbrales(id, datos);
  }

  @HttpCode(200)
  @Post(':id/dar-de-baja')
  @Roles(NombreRol.Administrador)
  darDeBaja(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _confirmacion: DarDeBajaInsumoDto,
  ): Promise<InsumoFicha> {
    return this.gestion.darDeBaja(id);
  }

  @HttpCode(200)
  @Post(':id/reactivar')
  @Roles(NombreRol.Administrador)
  reactivar(@Param('id', ParseUUIDPipe) id: string): Promise<InsumoReactivado> {
    return this.gestion.reactivar(id);
  }
}
