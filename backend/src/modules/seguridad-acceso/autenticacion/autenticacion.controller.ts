import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PermiteContrasenaProvisoria } from '../../../common/decorators/permite-contrasena-provisoria.decorator';
import { Publico } from '../../../common/decorators/publico.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { AutenticacionService } from './autenticacion.service';
import { IniciarSesionDto } from './dto/iniciar-sesion.dto';
import type {
  PerfilUsuario,
  RespuestaSesion,
} from './dto/respuesta-sesion.dto';

/** Máximo de intentos de ingreso por minuto desde una misma dirección. */
const LIMITE_INGRESOS = { default: { limit: 20, ttl: 60_000 } };

@Controller('auth')
export class AutenticacionController {
  constructor(private readonly autenticacion: AutenticacionService) {}

  @Publico()
  @Throttle(LIMITE_INGRESOS)
  @HttpCode(200)
  @Post('panel/login')
  iniciarSesionEnPanel(
    @Body() datos: IniciarSesionDto,
  ): Promise<RespuestaSesion> {
    return this.autenticacion.iniciarSesion(datos, 'panel');
  }

  @Publico()
  @Throttle(LIMITE_INGRESOS)
  @HttpCode(200)
  @Post('tienda/login')
  iniciarSesionEnTienda(
    @Body() datos: IniciarSesionDto,
  ): Promise<RespuestaSesion> {
    return this.autenticacion.iniciarSesion(datos, 'tienda');
  }

  @PermiteContrasenaProvisoria()
  @HttpCode(204)
  @Post('cerrar-sesion')
  async cerrarSesion(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<void> {
    await this.autenticacion.cerrarSesion(usuario.sesionId);
  }

  @PermiteContrasenaProvisoria()
  @Get('yo')
  obtenerPerfil(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<PerfilUsuario> {
    return this.autenticacion.obtenerPerfil(usuario.id);
  }
}
