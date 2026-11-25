import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
  CuponDeLaCompra,
  CompraVista,
  HorariosDeRetiro,
} from './dto/respuesta-compra.dto';
import { OrdenPorFechaDto } from '../../../common/utils/orden-por-fecha';

/** Compra de productos estándar: solo el cliente, y siempre las suyas. */
@Controller('compras')
@Roles(NombreRol.Cliente)
export class ComprasController {
  constructor(private readonly compras: ComprasService) {}

  @Get('horarios-retiro')
  horariosDeRetiro(): Promise<HorariosDeRetiro> {
    return this.compras.horariosDeRetiro();
  }

  /** El cupón de la campaña que el cliente puede usar, con lo que descontaría en su carrito. */
  @Get('cupon')
  cupon(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<CuponDeLaCompra> {
    return this.compras.cupon(usuario.id);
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
  /**
   * `?orden=compra` (por defecto) o `?orden=retiro`, y `?sentido=reciente` (por defecto: lo
   * último, arriba) o `?sentido=antiguo`.
   */
  @Get('historial')
  historial(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Query() consulta: OrdenPorFechaDto,
  ): Promise<CompraDelHistorial[]> {
    return this.compras.historial(usuario.id, consulta.orden, consulta.sentido);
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
