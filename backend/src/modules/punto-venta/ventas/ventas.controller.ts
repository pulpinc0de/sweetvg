import {
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { VentasService } from './ventas.service';

/** Ventas del local. Por ahora solo la entrega de las compras online; el resto llega con el punto de venta. */
@Controller('ventas')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class VentasController {
  constructor(private readonly ventas: VentasService) {}

  /** Marca una compra online pagada como retirada por el cliente. */
  @Post(':id/retirar')
  @HttpCode(200)
  async retirar(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ id: string; estado: string }> {
    const venta = await this.ventas.marcarRetirada(id);
    return { id: venta.id, estado: venta.estado };
  }
}
