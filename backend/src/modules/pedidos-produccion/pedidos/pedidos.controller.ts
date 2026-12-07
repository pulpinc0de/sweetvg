import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { Roles } from '../../../common/decorators/roles.decorator';
import type { Pagina } from '../../../common/utils/paginacion';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { AgendaInicioService } from './agenda-inicio.service';
import { ConsultaPedidosService } from './consulta-pedidos.service';
import type { AgendaDelInicio } from './dto/respuesta-agenda-inicio.dto';
import { GestionPedidosService } from './gestion-pedidos.service';
import { AgendaPedidosDto } from './dto/agenda-pedidos.dto';
import { BuscarPedidosDto } from './dto/buscar-pedidos.dto';
import { CancelarPedidoNegocioDto } from './dto/cancelar-pedido-negocio.dto';
import { EstadoVistoDto } from './dto/estado-visto.dto';
import { ModificarPedidoDto } from './dto/modificar-pedido.dto';
import type {
  AgendaDeProduccion,
  ResumenDelInicio,
  DetalleDePedidoNegocio,
  PedidoCanceladoPorCliente,
  PedidoDeAgenda,
  PedidoEncontrado,
} from './dto/respuesta-pedido.dto';
import {
  InsumosDelPedidoService,
  type PedidoConAvisoDeInsumos,
} from './insumos-del-pedido.service';

/** Los pedidos personalizados, para el personal del negocio (empleados y Administrador). */
@Controller('pedidos')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class PedidosController {
  constructor(
    private readonly consulta: ConsultaPedidosService,
    private readonly gestion: GestionPedidosService,
    private readonly insumosDelPedido: InsumosDelPedidoService,
    private readonly agendaInicio: AgendaInicioService,
  ) {}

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

  /** Consultar Agenda de Producción: las órdenes en curso, con la carga de cada semana. */
  @Get('agenda-produccion')
  agendaProduccion(): Promise<AgendaDeProduccion> {
    return this.consulta.agendaProduccion();
  }

  /** Los números del inicio del panel: pedidos en curso y cómo viene la producción. */
  @Get('resumen-inicio')
  resumenDelInicio(): Promise<ResumenDelInicio> {
    return this.consulta.resumenDelInicio();
  }

  /** La agenda del inicio del panel: retiros de la semana y carga de las semanas que vienen. */
  @Get('agenda-inicio')
  agendaDelInicio(): Promise<AgendaDelInicio> {
    return this.agendaInicio.obtener();
  }

  /** Los pedidos en curso con insumos faltantes o reservados en lotes que vencen antes del retiro. */
  @Get('avisos-de-insumos')
  avisosDeInsumos(): Promise<PedidoConAvisoDeInsumos[]> {
    return this.insumosDelPedido.pedidosConAvisos();
  }

  /** Los pedidos que cancelaron los clientes en los últimos días, para el aviso del inicio. */
  @Get('cancelados-por-clientes')
  canceladosPorClientes(): Promise<PedidoCanceladoPorCliente[]> {
    return this.consulta.canceladosPorClientes();
  }

  @Get(':id')
  detalle(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DetalleDePedidoNegocio> {
    return this.consulta.detalle(id);
  }

  /** Modificar Pedido: devuelve el detalle actualizado. */
  @Patch(':id')
  async modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ModificarPedidoDto,
  ): Promise<DetalleDePedidoNegocio> {
    await this.gestion.modificar(id, datos);
    return this.consulta.detalle(id);
  }

  /** Cancelar Pedido Presencial (lo cancela el negocio): devuelve el detalle actualizado. */
  @Post(':id/cancelar')
  @HttpCode(200)
  async cancelar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: CancelarPedidoNegocioDto,
  ): Promise<DetalleDePedidoNegocio> {
    await this.gestion.cancelar(usuario.id, id, datos);
    return this.consulta.detalle(id);
  }

  /** Gestionar Estado de Producción: avanza un paso y devuelve el detalle actualizado. */
  @Post(':id/avanzar')
  @HttpCode(200)
  async avanzar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: EstadoVistoDto,
  ): Promise<DetalleDePedidoNegocio> {
    await this.gestion.avanzar(usuario.id, id, datos);
    return this.consulta.detalle(id);
  }
}
