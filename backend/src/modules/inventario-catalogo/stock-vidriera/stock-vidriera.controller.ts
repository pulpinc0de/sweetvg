import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ConsultarExistenciasVidrieraDto } from './dto/consultar-existencias-vidriera.dto';
import {
  type ExistenciaProducto,
  ExistenciasVidrieraService,
} from './existencias-vidriera.service';

/** El stock de la vidriera, para el personal del negocio. */
@Controller('stock-vidriera')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class StockVidrieraController {
  constructor(private readonly existencias: ExistenciasVidrieraService) {}

  /** Pestaña "Productos Terminados" de Consultar Existencias. */
  @Get('existencias')
  consultar(
    @Query() filtros: ConsultarExistenciasVidrieraDto,
  ): Promise<ExistenciaProducto[]> {
    return this.existencias.consultar(filtros);
  }
}
