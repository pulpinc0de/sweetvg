import { Body, Controller, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { AjustarOrdenDto } from './dto/ajustar-orden.dto';
import { ProduccionService } from './produccion.service';

/** Las órdenes de producción. El ajuste del tiempo estimado es solo del Administrador. */
@Controller('produccion/ordenes')
@Roles(NombreRol.Administrador)
export class ProduccionController {
  constructor(private readonly produccion: ProduccionService) {}

  @Patch(':id/ajuste')
  async ajustar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: AjustarOrdenDto,
  ): Promise<{
    id: string;
    ajusteManual: number;
    tiempoEstimadoDias: number;
    fechaInicioSugerida: string;
  }> {
    const orden = await this.produccion.ajustar(id, datos.ajusteManual);
    return {
      id: orden.id,
      ajusteManual: orden.ajusteManual,
      tiempoEstimadoDias: orden.tiempoEstimadoDias + orden.ajusteManual,
      fechaInicioSugerida: orden.fechaInicioSugerida,
    };
  }
}
