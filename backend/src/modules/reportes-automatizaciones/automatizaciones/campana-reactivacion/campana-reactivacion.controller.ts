import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { Roles } from '../../../../common/decorators/roles.decorator';
import { NombreRol } from '../../../seguridad-acceso/empleados/entities/rol.entity';
import { CampanaReactivacionService } from './campana-reactivacion.service';
import {
  GuardarCampanaDto,
  UsarRecomendadoDto,
  VistaPreviaCampanaDto,
} from './dto/guardar-campana.dto';
import type {
  ConfiguracionCampana,
  ConfiguracionGuardada,
  Destinatarios,
  ResultadoEjecucion,
  VistaPreviaCorreo,
} from './dto/respuesta-campana.dto';

/** Configurar Campaña de Reactivación de Clientes (MI-03): solo el Administrador. */
@Controller('campana-reactivacion')
@Roles(NombreRol.Administrador)
export class CampanaReactivacionController {
  constructor(private readonly campana: CampanaReactivacionService) {}

  @Get()
  obtener(): Promise<ConfiguracionCampana> {
    return this.campana.obtener();
  }

  @Patch()
  guardar(@Body() datos: GuardarCampanaDto): Promise<ConfiguracionGuardada> {
    return this.campana.guardar(datos);
  }

  @Post('vista-previa')
  @HttpCode(200)
  vistaPrevia(@Body() datos: VistaPreviaCampanaDto): VistaPreviaCorreo {
    return this.campana.vistaPrevia(datos);
  }

  /** Para la confirmación de "Ejecutar ahora": a cuántos clientes se les escribiría. */
  @Get('destinatarios')
  destinatarios(): Promise<Destinatarios> {
    return this.campana.destinatarios();
  }

  @Post('ejecutar')
  @HttpCode(200)
  ejecutar(): Promise<ResultadoEjecucion> {
    return this.campana.ejecutarAhora();
  }

  /**
   * Acepta la recomendación del reporte de efectividad: el porcentaje elegido (uno de los dos que
   * se están probando en ese grupo) pasa a ser el principal, y el otro queda como de prueba.
   */
  @Post('usar-recomendado')
  @HttpCode(200)
  async usarRecomendado(
    @Body() datos: UsarRecomendadoDto,
  ): Promise<ConfiguracionCampana> {
    await this.campana.usarPorcentajeRecomendado(
      datos.segmento,
      datos.porcentaje,
    );
    return this.campana.obtener();
  }
}
