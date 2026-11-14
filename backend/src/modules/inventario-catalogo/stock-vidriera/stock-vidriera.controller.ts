import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ConsultarExistenciasVidrieraDto } from './dto/consultar-existencias-vidriera.dto';
import {
  BuscarProductosParaProducirDto,
  RegistrarMermaDto,
  RegistrarProduccionDto,
} from './dto/produccion-vidriera.dto';
import {
  type MermaRegistrada,
  MermasVidrieraService,
} from './mermas-vidriera.service';
import {
  type ProduccionCalculada,
  type ProduccionRegistrada,
  type ProductoParaProducir,
  ProduccionVidrieraService,
} from './produccion-vidriera.service';
import {
  type ExistenciaProducto,
  ExistenciasVidrieraService,
} from './existencias-vidriera.service';

/** El stock de la vidriera, para el personal del negocio. */
@Controller('stock-vidriera')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class StockVidrieraController {
  constructor(
    private readonly existencias: ExistenciasVidrieraService,
    private readonly produccion: ProduccionVidrieraService,
    private readonly mermas: MermasVidrieraService,
  ) {}

  /** Pestaña "Productos Terminados" de Consultar Existencias. */
  @Get('existencias')
  consultar(
    @Query() filtros: ConsultarExistenciasVidrieraDto,
  ): Promise<ExistenciaProducto[]> {
    return this.existencias.consultar(filtros);
  }

  /** Los productos que se pueden elaborar para la vitrina, con las escalas de su receta. */
  @Get('produccion/productos')
  productosParaProducir(
    @Query() filtros: BuscarProductosParaProducirDto,
  ): Promise<ProductoParaProducir[]> {
    return this.produccion.productosParaProducir(filtros);
  }

  /** Qué insumos se van a descontar y si alcanzan, sin registrar nada. */
  @HttpCode(200)
  @Post('produccion/calcular')
  calcularProduccion(
    @Body() datos: RegistrarProduccionDto,
  ): Promise<ProduccionCalculada> {
    return this.produccion.calcular(datos);
  }

  @Post('produccion')
  registrarProduccion(
    @Body() datos: RegistrarProduccionDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<ProduccionRegistrada> {
    return this.produccion.registrar(datos, usuario.id);
  }

  @Post('mermas')
  registrarMerma(
    @Body() datos: RegistrarMermaDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<MermaRegistrada> {
    return this.mermas.registrar(datos, usuario.id);
  }
}
