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
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import type { Pagina } from '../../../common/utils/paginacion';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { BuscarInsumosDto } from './dto/buscar-insumos.dto';
import { BuscarLotesPorVencerDto } from './dto/buscar-lotes-por-vencer.dto';
import { ConsultarExistenciasDto } from './dto/consultar-existencias.dto';
import { ConfigurarUmbralesDto } from './dto/configurar-umbrales.dto';
import { DarDeBajaInsumoDto } from './dto/dar-de-baja-insumo.dto';
import { ModificarInsumoDto } from './dto/modificar-insumo.dto';
import { RegistrarEntradaLoteDto } from './dto/registrar-entrada-lote.dto';
import { RegistrarInsumoDto } from './dto/registrar-insumo.dto';
import { RegistrarMovimientoDto } from './dto/registrar-movimiento.dto';
import type {
  ExistenciaInsumo,
  InsumoFicha,
  InventarioActualizado,
  LotePorVencer,
  ResumenStockBajo,
  ResumenVencimientos,
  InsumoReactivado,
  InsumoResumen,
  UnidadMedidaOpcion,
} from './dto/respuesta-insumo.dto';
import { GestionInsumosService } from './gestion-insumos.service';
import { MovimientosInsumoService } from './movimientos-insumo.service';
import { VencimientosService } from './vencimientos.service';

/**
 * Insumos del depósito. El Empleado los busca y consulta, registra entradas de lotes y salidas,
 * y consulta existencias y lotes por vencer; darlos de alta, modificarlos, darlos de baja,
 * reactivarlos y configurar sus umbrales es del Administrador.
 */
@Controller('insumos')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class InsumosController {
  constructor(
    private readonly gestion: GestionInsumosService,
    private readonly movimientos: MovimientosInsumoService,
    private readonly vencimientos: VencimientosService,
  ) {}

  @Get('unidades-medida')
  unidades(): Promise<UnidadMedidaOpcion[]> {
    return this.gestion.unidades();
  }

  /** Pestaña "Materias Primas" de Consultar Existencias. */
  @Get('existencias')
  existencias(
    @Query() filtros: ConsultarExistenciasDto,
  ): Promise<ExistenciaInsumo[]> {
    return this.gestion.existencias(filtros);
  }

  /** Para el aviso del inicio del panel: insumos por debajo de su mínimo. */
  @Get('resumen-stock-bajo')
  resumenStockBajo(): Promise<ResumenStockBajo> {
    return this.gestion.resumenStockBajo();
  }

  @Get('lotes/por-vencer')
  lotesPorVencer(
    @Query() filtros: BuscarLotesPorVencerDto,
  ): Promise<LotePorVencer[]> {
    return this.vencimientos.lotesPorVencer(filtros);
  }

  /** Para el aviso del inicio del panel. */
  @Get('lotes/resumen-vencimientos')
  resumenVencimientos(): Promise<ResumenVencimientos> {
    return this.vencimientos.resumen();
  }

  @Post()
  @Roles(NombreRol.Administrador)
  registrar(@Body() datos: RegistrarInsumoDto): Promise<InsumoFicha> {
    return this.gestion.registrar(datos);
  }

  @Get()
  buscar(@Query() filtros: BuscarInsumosDto): Promise<Pagina<InsumoResumen>> {
    return this.gestion.buscar(filtros);
  }

  @Get(':id')
  ficha(@Param('id', ParseUUIDPipe) id: string): Promise<InsumoFicha> {
    return this.gestion.ficha(id);
  }

  @Patch(':id')
  @Roles(NombreRol.Administrador)
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ModificarInsumoDto,
  ): Promise<InsumoFicha> {
    return this.gestion.modificar(id, datos);
  }

  @Patch(':id/umbrales')
  @Roles(NombreRol.Administrador)
  configurarUmbrales(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: ConfigurarUmbralesDto,
  ): Promise<InventarioActualizado> {
    return this.gestion.configurarUmbrales(id, datos);
  }

  @HttpCode(200)
  @Post(':id/dar-de-baja')
  @Roles(NombreRol.Administrador)
  darDeBaja(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _confirmacion: DarDeBajaInsumoDto,
  ): Promise<InsumoFicha> {
    return this.gestion.darDeBaja(id);
  }

  @Post(':id/lotes')
  registrarEntradaLote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: RegistrarEntradaLoteDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<InventarioActualizado> {
    return this.movimientos.registrarEntrada(id, datos, usuario.id);
  }

  @Post(':id/movimientos')
  registrarMovimiento(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: RegistrarMovimientoDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<InventarioActualizado> {
    return this.movimientos.registrarMovimiento(id, datos, usuario.id);
  }

  @HttpCode(200)
  @Post(':id/reactivar')
  @Roles(NombreRol.Administrador)
  reactivar(@Param('id', ParseUUIDPipe) id: string): Promise<InsumoReactivado> {
    return this.gestion.reactivar(id);
  }
}
