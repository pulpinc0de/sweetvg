import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ConfiguracionService } from './configuracion.service';
import { ActualizarParametrosDto } from './dto/actualizar-parametros.dto';

/** Lo que se muestra de los parámetros del sistema. Por ahora solo el valor de la hora se puede cambiar. */
export interface ParametrosVista {
  /** Editable. */
  costoManoObraHora: number;
  plazoRespuestaDias: number;
  plazoPagoSenaHoras: number;
  porcentajeSenaDefecto: number;
  anticipacionMinimaTortaDias: number;
  anticipacionMinimaMesaDulceDias: number;
  anticipacionMinimaTortaMesaDulceDias: number;
  limitePedidosPorCliente: number;
}

/** Parámetros del sistema: solo el Administrador. */
@Controller('configuracion')
@Roles(NombreRol.Administrador)
export class ConfiguracionController {
  constructor(private readonly configuracion: ConfiguracionService) {}

  @Get()
  async ver(): Promise<ParametrosVista> {
    return this.aVista(await this.configuracion.obtener());
  }

  @Patch()
  async actualizar(
    @Body() datos: ActualizarParametrosDto,
  ): Promise<ParametrosVista> {
    return this.aVista(
      await this.configuracion.actualizarCostoManoObraHora(
        datos.costoManoObraHora,
      ),
    );
  }

  private aVista(
    c: Awaited<ReturnType<ConfiguracionService['obtener']>>,
  ): ParametrosVista {
    return {
      costoManoObraHora: c.costoManoObraHora,
      plazoRespuestaDias: c.plazoRespuestaDias,
      plazoPagoSenaHoras: c.plazoPagoSenaHoras,
      porcentajeSenaDefecto: c.porcentajeSenaDefecto,
      anticipacionMinimaTortaDias: c.anticipacionMinimaTortaDias,
      anticipacionMinimaMesaDulceDias: c.anticipacionMinimaMesaDulceDias,
      anticipacionMinimaTortaMesaDulceDias:
        c.anticipacionMinimaTortaMesaDulceDias,
      limitePedidosPorCliente: c.limitePedidosPorCliente,
    };
  }
}
