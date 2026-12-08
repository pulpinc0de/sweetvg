import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import {
  CategoriasService,
  type CategoriaVista,
} from '../productos/categorias.service';
import { CrearCategoriaDto, ModificarCategoriaDto } from './dto/categoria.dto';

/**
 * Categorías del catálogo: solo el Administrador. Va registrado antes que el controlador de
 * productos para que "categorias" no se tome como el id de un producto.
 */
@Controller('productos/categorias')
@Roles(NombreRol.Administrador)
export class CategoriasController {
  constructor(private readonly categorias: CategoriasService) {}

  @Get()
  listar(): Promise<CategoriaVista[]> {
    return this.categorias.listar();
  }

  @Post()
  crear(@Body() datos: CrearCategoriaDto): Promise<CategoriaVista> {
    return this.categorias.crear(datos);
  }

  @Patch(':id')
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ModificarCategoriaDto,
  ): Promise<CategoriaVista> {
    return this.categorias.modificar(id, datos);
  }
}
