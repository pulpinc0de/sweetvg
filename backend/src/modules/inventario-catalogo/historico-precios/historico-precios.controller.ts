import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import {
  BuscarElementoDto,
  ConsultarHistoricoDto,
} from './dto/consultar-historico.dto';
import type {
  HistoricoInsumo,
  HistoricoPresentacion,
  InsumoParaHistorico,
  ProductoParaHistorico,
} from './dto/respuesta-historico.dto';
import { HistoricoPreciosService } from './historico-precios.service';

/** Consultar Histórico de Precios (UC-58): solo el Administrador. */
@Controller('historico-precios')
@Roles(NombreRol.Administrador)
export class HistoricoPreciosController {
  constructor(private readonly historico: HistoricoPreciosService) {}

  @Get('insumos')
  buscarInsumos(
    @Query() datos: BuscarElementoDto,
  ): Promise<InsumoParaHistorico[]> {
    return this.historico.buscarInsumos(datos);
  }

  @Get('productos')
  buscarProductos(
    @Query() datos: BuscarElementoDto,
  ): Promise<ProductoParaHistorico[]> {
    return this.historico.buscarProductos(datos);
  }

  @Get('insumos/:id')
  deInsumo(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() datos: ConsultarHistoricoDto,
  ): Promise<HistoricoInsumo> {
    return this.historico.deInsumo(id, datos);
  }

  @Get('presentaciones/:id')
  dePresentacion(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() datos: ConsultarHistoricoDto,
  ): Promise<HistoricoPresentacion> {
    return this.historico.dePresentacion(id, datos);
  }
}
