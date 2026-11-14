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
  CrearOpcionTortaDto,
  ModificarOpcionTortaDto,
  type OpcionTortaVista,
} from './dto/opcion-torta.dto';
import { OpcionesTortaService } from './opciones-torta.service';

/** Sabores y rellenos de la torta personalizada, en Parámetros: solo el Administrador. */
@Controller('configuracion/opciones-torta')
@Roles(NombreRol.Administrador)
export class OpcionesTortaController {
  constructor(private readonly opciones: OpcionesTortaService) {}

  @Get()
  listar(): Promise<OpcionTortaVista[]> {
    return this.opciones.listar();
  }

  @Post()
  crear(@Body() datos: CrearOpcionTortaDto): Promise<OpcionTortaVista> {
    return this.opciones.crear(datos);
  }

  @Patch(':id')
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ModificarOpcionTortaDto,
  ): Promise<OpcionTortaVista> {
    return this.opciones.modificar(id, datos);
  }
}
