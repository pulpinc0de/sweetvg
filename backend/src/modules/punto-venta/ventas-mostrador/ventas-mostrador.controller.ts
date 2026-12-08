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
import type { Pagina } from '../../../common/utils/paginacion';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { BuscarCobrosDePedidosDto } from './dto/buscar-cobros-de-pedidos.dto';
import { BuscarVentasDto } from './dto/buscar-ventas.dto';
import { CalcularVentaDto } from './dto/calcular-venta.dto';
import { RegistrarVentaDto } from './dto/registrar-venta.dto';
import type {
  CatalogoDelMostrador,
  CobroDePedidoResumen,
  ComprobanteDeVenta,
  VentaCalculada,
  VentaResumen,
} from './dto/respuesta-venta.dto';
import { VentasMostradorService } from './ventas-mostrador.service';

/** El punto de venta del local: vender, buscar y anular ventas de mostrador. */
@Controller('punto-venta')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class VentasMostradorController {
  constructor(private readonly servicio: VentasMostradorService) {}

  @Get('productos')
  catalogo(): Promise<CatalogoDelMostrador> {
    return this.servicio.catalogo();
  }

  /** Calcula los totales (y el vuelto) sin guardar nada. */
  @Post('ventas/calcular')
  @HttpCode(200)
  calcular(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() datos: CalcularVentaDto,
  ): Promise<VentaCalculada> {
    return this.servicio.calcular(usuario, datos);
  }

  @Post('ventas')
  registrar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() datos: RegistrarVentaDto,
  ): Promise<ComprobanteDeVenta> {
    return this.servicio.registrar(usuario, datos);
  }

  @Get('ventas')
  buscar(@Query() filtros: BuscarVentasDto): Promise<Pagina<VentaResumen>> {
    return this.servicio.buscar(filtros);
  }

  /** Las señas y los saldos cobrados de los pedidos personalizados. */
  @Get('cobros-de-pedidos')
  buscarCobrosDePedidos(
    @Query() filtros: BuscarCobrosDePedidosDto,
  ): Promise<Pagina<CobroDePedidoResumen>> {
    return this.servicio.buscarCobrosDePedidos(filtros);
  }

  @Get('ventas/:id')
  detalle(@Param('id', ParseUUIDPipe) id: string): Promise<ComprobanteDeVenta> {
    return this.servicio.detalle(id);
  }

  /** Marca una compra online pagada como retirada por el cliente. */
  @Post('ventas/:id/retirar')
  @HttpCode(200)
  retirar(@Param('id', ParseUUIDPipe) id: string): Promise<ComprobanteDeVenta> {
    return this.servicio.marcarRetirada(id);
  }

  @Post('ventas/:id/anular')
  @HttpCode(200)
  anular(@Param('id', ParseUUIDPipe) id: string): Promise<ComprobanteDeVenta> {
    return this.servicio.anular(id);
  }
}
