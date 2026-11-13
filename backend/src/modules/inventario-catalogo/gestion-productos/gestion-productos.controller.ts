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
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import type { Pagina } from '../../../common/utils/paginacion';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { BuscarProductosDto } from './dto/buscar-productos.dto';
import { DefinicionProductoDto } from './dto/definicion-producto.dto';
import type {
  CostosCalculados,
  OpcionesDeProducto,
  ProductoFicha,
  ProductoGuardado,
  ProductoResumen,
} from './dto/respuesta-producto.dto';
import { GestionProductosService } from './gestion-productos.service';

/**
 * El catálogo de productos para el personal. El Empleado busca productos; la ficha técnica con
 * costos, el alta y la modificación son del Administrador.
 */
@Controller('productos')
@Roles(NombreRol.Administrador)
export class GestionProductosController {
  constructor(private readonly gestion: GestionProductosService) {}

  @Get()
  @Roles(NombreRol.Administrador, NombreRol.Empleado)
  buscar(
    @Query() filtros: BuscarProductosDto,
  ): Promise<Pagina<ProductoResumen>> {
    return this.gestion.buscar(filtros);
  }

  @Get('opciones')
  opciones(): Promise<OpcionesDeProducto> {
    return this.gestion.opciones();
  }

  /** Costos en vivo mientras se carga el formulario. No guarda nada. */
  @HttpCode(200)
  @Post('calcular')
  calcular(
    @Body() definicion: DefinicionProductoDto,
  ): Promise<CostosCalculados> {
    return this.gestion.calcular(definicion);
  }

  @Post()
  registrar(
    @Body() definicion: DefinicionProductoDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<ProductoGuardado> {
    return this.gestion.registrar(definicion, usuario.id);
  }

  @Get(':id')
  ficha(@Param('id', ParseUUIDPipe) id: string): Promise<ProductoFicha> {
    return this.gestion.ficha(id);
  }

  @Patch(':id')
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() definicion: DefinicionProductoDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<ProductoGuardado> {
    return this.gestion.modificar(id, definicion, usuario.id);
  }
}
