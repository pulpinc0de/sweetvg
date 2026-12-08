import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { Publico } from '../../../../common/decorators/publico.decorator';
import { ResponderCotizacionDto } from './dto/responder-cotizacion.dto';
import type { CotizacionParaProveedor } from './dto/respuesta-rondas.dto';
import { RondasCotizacionService } from './rondas-cotizacion.service';

/**
 * La página donde el proveedor carga sus precios. No tiene usuario: lo identifica el enlace de su
 * correo, que solo sirve para su solicitud y vence (decisión del 20/11/2026).
 */
@Controller('cotizacion-proveedor')
export class CotizacionProveedorController {
  constructor(private readonly rondas: RondasCotizacionService) {}

  @Publico()
  @Get(':token')
  ver(@Param('token') token: string): Promise<CotizacionParaProveedor> {
    return this.rondas.verComoProveedor(token);
  }

  /** Guarda (o corrige) el precio y la cantidad de cada insumo. */
  @Publico()
  @Put(':token')
  responder(
    @Param('token') token: string,
    @Body() datos: ResponderCotizacionDto,
  ): Promise<CotizacionParaProveedor> {
    return this.rondas.responder(token, datos);
  }
}
