import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { CarritoService } from './carrito.service';
import { AgregarAlCarritoDto } from './dto/agregar-al-carrito.dto';
import { ModificarCantidadDto } from './dto/modificar-cantidad.dto';
import type { CarritoVista } from './dto/respuesta-carrito.dto';

/** Carrito de compras: solo el cliente, y siempre el suyo. Cada operación devuelve el carrito actualizado. */
@Controller('carrito')
@Roles(NombreRol.Cliente)
export class CarritoController {
  constructor(private readonly carrito: CarritoService) {}

  @Get()
  ver(@UsuarioActual() usuario: UsuarioAutenticado): Promise<CarritoVista> {
    return this.carrito.ver(usuario.id);
  }

  @Post('items')
  @HttpCode(200)
  agregar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() datos: AgregarAlCarritoDto,
  ): Promise<CarritoVista> {
    return this.carrito.agregar(usuario.id, datos);
  }

  @Patch('items/:id')
  modificarCantidad(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ModificarCantidadDto,
  ): Promise<CarritoVista> {
    return this.carrito.modificarCantidad(usuario.id, id, datos);
  }

  @Delete('items/:id')
  quitar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CarritoVista> {
    return this.carrito.quitar(usuario.id, id);
  }
}
