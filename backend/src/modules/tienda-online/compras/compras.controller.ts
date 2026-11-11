import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ComprasService } from './compras.service';
import { IniciarCompraDto } from './dto/iniciar-compra.dto';
import type {
  CompraDelHistorial,
  CompraIniciada,
  CompraVista,
  HorariosDeRetiro,
} from './dto/respuesta-compra.dto';

/** Compra de productos estándar: solo el cliente, y siempre las suyas. */
@Controller('compras')
@Roles(NombreRol.Cliente)
export class ComprasController {
  constructor(private readonly compras: ComprasService) {}

  @Get('horarios-retiro')
  horariosDeRetiro(): Promise<HorariosDeRetiro> {
    return this.compras.horariosDeRetiro();
  }

  @Post()
  @HttpCode(200)
  iniciar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() datos: IniciarCompraDto,
  ): Promise<CompraIniciada> {
    return this.compras.iniciarCompra(usuario.id, datos);
  }

  // Va antes que `:id`: si no, "historial" se tomaría por el identificador de una compra.
  @Get('historial')
  historial(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<CompraDelHistorial[]> {
    return this.compras.historial(usuario.id);
  }

  @Get(':id')
  ver(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CompraVista> {
    return this.compras.verCompra(usuario.id, id);
  }

  @Post(':id/verificar-pago')
  @HttpCode(200)
  verificarPago(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CompraVista> {
    return this.compras.verificarPago(usuario.id, id);
  }
}
