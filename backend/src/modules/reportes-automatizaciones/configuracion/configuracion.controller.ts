import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ConfiguracionService } from './configuracion.service';
import { ActualizarParametrosDto } from './dto/actualizar-parametros.dto';
import {
  CambiarCotizacionAutomaticaDto,
  type EstadoCotizacionAutomatica,
} from './dto/cambiar-cotizacion-automatica.dto';
import {
  aVistaDeParametros,
  type ParametroVista,
} from './parametros.definicion';

/** Parámetros del sistema: solo el Administrador. */
@Controller('configuracion')
@Roles(NombreRol.Administrador)
export class ConfiguracionController {
  constructor(private readonly configuracion: ConfiguracionService) {}

  /** Todos los parámetros con su valor, su explicación y el rango permitido. */
  @Get()
  async ver(): Promise<ParametroVista[]> {
    return aVistaDeParametros(await this.configuracion.obtener());
  }

  /** Cambia los parámetros indicados y devuelve todos como quedaron. */
  @Patch()
  async actualizar(
    @Body() datos: ActualizarParametrosDto,
  ): Promise<ParametroVista[]> {
    return aVistaDeParametros(await this.configuracion.actualizar(datos));
  }

  /** Si la cotización automática a proveedores (MI-02) está prendida. */
  @Get('cotizacion-automatica')
  async verCotizacionAutomatica(): Promise<EstadoCotizacionAutomatica> {
    const { cotizacionAutomaticaActiva } = await this.configuracion.obtener();
    return { activa: cotizacionAutomaticaActiva };
  }

  @Patch('cotizacion-automatica')
  async cambiarCotizacionAutomatica(
    @Body() datos: CambiarCotizacionAutomaticaDto,
  ): Promise<EstadoCotizacionAutomatica> {
    return {
      activa: await this.configuracion.cambiarCotizacionAutomatica(
        datos.activa,
      ),
    };
  }
}
