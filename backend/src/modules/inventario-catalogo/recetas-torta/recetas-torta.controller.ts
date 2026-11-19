import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { GuardarRecetaTortaDto } from './dto/guardar-receta-torta.dto';
import type {
  OpcionConReceta,
  RecetaTortaVista,
} from './dto/respuesta-receta-torta.dto';
import { RecetasTortaService } from './recetas-torta.service';

/** Las recetas por kilo de los sabores y rellenos de torta: solo el Administrador. */
@Controller('recetas-torta')
@Roles(NombreRol.Administrador)
export class RecetasTortaController {
  constructor(private readonly servicio: RecetasTortaService) {}

  @Get()
  listar(): Promise<OpcionConReceta[]> {
    return this.servicio.listar();
  }

  @Get(':opcionId')
  ver(
    @Param('opcionId', ParseUUIDPipe) opcionId: string,
  ): Promise<RecetaTortaVista> {
    return this.servicio.ver(opcionId);
  }

  @Put(':opcionId')
  guardar(
    @Param('opcionId', ParseUUIDPipe) opcionId: string,
    @Body() datos: GuardarRecetaTortaDto,
  ): Promise<RecetaTortaVista> {
    return this.servicio.guardar(opcionId, datos);
  }
}
