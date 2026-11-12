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
import { CancelarPedidoDto } from './dto/cancelar-pedido.dto';
import { MisPedidosService, type PedidoPropio } from './mis-pedidos.service';

/** "Mis Pedidos": solo el cliente, y siempre los suyos. */
@Controller('mis-pedidos')
@Roles(NombreRol.Cliente)
export class MisPedidosController {
  constructor(private readonly misPedidos: MisPedidosService) {}

  @Get()
  listar(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<PedidoPropio[]> {
    return this.misPedidos.listar(usuario.id);
  }

  /** Un pedido confirmado, para pagar su seña o ver cómo va. */
  @Get('pedidos/:id')
  verPedido(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PedidoPropio> {
    return this.misPedidos.verPedido(usuario.id, id);
  }

  /**
   * El cliente cancela un pedido: sin cargo si todavía espera la seña, y sin reintegro de la
   * seña si ya la pagó y está dentro del plazo.
   */
  @Post('pedidos/:id/cancelar')
  @HttpCode(200)
  cancelarPedido(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelarPedidoDto,
  ): Promise<PedidoPropio> {
    return this.misPedidos.cancelarPedido(usuario.id, id, dto.estadoVisto);
  }
}
