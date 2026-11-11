import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import type { Pagina } from '../../../common/utils/paginacion';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ConsultaPedidosService } from './consulta-pedidos.service';
import { AgendaPedidosDto } from './dto/agenda-pedidos.dto';
import { BuscarPedidosDto } from './dto/buscar-pedidos.dto';
import type {
  DetalleDePedidoNegocio,
  PedidoDeAgenda,
  PedidoEncontrado,
} from './dto/respuesta-pedido.dto';

/** Los pedidos personalizados, para el personal del negocio (empleados y Administrador). */
@Controller('pedidos')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class PedidosController {
  constructor(private readonly consulta: ConsultaPedidosService) {}

  @Get()
  buscar(
    @Query() filtros: BuscarPedidosDto,
  ): Promise<Pagina<PedidoEncontrado>> {
    return this.consulta.buscar(filtros);
  }

  @Get('agenda')
  agenda(@Query() filtros: AgendaPedidosDto): Promise<PedidoDeAgenda[]> {
    return this.consulta.agenda(filtros);
  }

  @Get(':id')
  detalle(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DetalleDePedidoNegocio> {
    return this.consulta.detalle(id);
  }
}
