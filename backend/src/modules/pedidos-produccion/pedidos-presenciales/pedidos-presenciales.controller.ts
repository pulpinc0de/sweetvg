import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ConsultaHorariosDto } from '../../tienda-online/solicitudes/dto/consulta-horarios.dto';
import type { HorariosDeSolicitud } from '../../tienda-online/solicitudes/dto/respuesta-solicitud.dto';
import { ConsultarCapacidadDto } from './dto/consultar-capacidad.dto';
import { PresupuestoPresencialDto } from './dto/presupuesto-presencial.dto';
import {
  RevisarArmadoDto,
  type RevisionDeArmado,
} from '../solicitudes-negocio/dto/revisar-armado.dto';
import { RegistrarPedidoPresencialDto } from './dto/registrar-pedido-presencial.dto';
import type {
  CapacidadDeLaSemana,
  OpcionesPedidoPresencial,
  PedidoPresencialRegistrado,
  PresupuestoPresencial,
} from './dto/respuesta-pedido-presencial.dto';
import { PedidosPresencialesService } from './pedidos-presenciales.service';

/** El pedido personalizado que se toma en el local, para el personal del negocio. */
@Controller('pedidos-presenciales')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class PedidosPresencialesController {
  constructor(private readonly servicio: PedidosPresencialesService) {}

  @Get('opciones')
  opciones(): Promise<OpcionesPedidoPresencial> {
    return this.servicio.opciones();
  }

  @Get('horarios-retiro')
  horariosDeRetiro(
    @Query() consulta: ConsultaHorariosDto,
  ): Promise<HorariosDeSolicitud> {
    return this.servicio.horariosDeRetiro(consulta.tipo);
  }

  @Get('capacidad')
  capacidad(
    @Query() consulta: ConsultarCapacidadDto,
  ): Promise<CapacidadDeLaSemana> {
    return this.servicio.capacidad(consulta.fecha);
  }

  /** Calcula el precio sin guardar nada. */
  @Post('presupuesto')
  @HttpCode(200)
  presupuesto(
    @Body() datos: PresupuestoPresencialDto,
  ): Promise<PresupuestoPresencial> {
    return this.servicio.presupuesto(datos);
  }

  /** Avisa mientras se arma la torta si los pisos no se pueden apilar así (sin guardar nada). */
  @Post('revisar-armado')
  @HttpCode(200)
  revisarArmado(@Body() datos: RevisarArmadoDto): RevisionDeArmado {
    return this.servicio.revisarArmado(datos);
  }

  /** Guarda el pedido y el cobro de la seña, juntos. */
  @Post()
  registrar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() datos: RegistrarPedidoPresencialDto,
  ): Promise<PedidoPresencialRegistrado> {
    return this.servicio.registrar(usuario.id, datos);
  }
}
