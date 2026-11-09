import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PermiteContrasenaProvisoria } from '../../../common/decorators/permite-contrasena-provisoria.decorator';
import { Publico } from '../../../common/decorators/publico.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { AutenticacionService } from './autenticacion.service';
import { GoogleAuthService } from './google-auth.service';
import { IniciarSesionDto } from './dto/iniciar-sesion.dto';
import { IniciarSesionGoogleDto } from './dto/iniciar-sesion-google.dto';
import { RegistrarClienteDto } from './dto/registrar-cliente.dto';
import { ReenviarVerificacionDto } from './dto/reenviar-verificacion.dto';
import type { RespuestaRegistro } from './dto/respuesta-registro.dto';
import type {
  PerfilUsuario,
  RespuestaSesion,
} from './dto/respuesta-sesion.dto';
import { VerificarCorreoDto } from './dto/verificar-correo.dto';
import { RegistroClienteService } from './registro-cliente.service';

/** Máximo de intentos de ingreso por minuto desde una misma dirección. */
const LIMITE_INGRESOS = { default: { limit: 20, ttl: 60_000 } };
/** Registro y verificación de correo: más estricto, porque envían correos. */
const LIMITE_REGISTROS = { default: { limit: 10, ttl: 60_000 } };

@Controller('auth')
export class AutenticacionController {
  constructor(
    private readonly autenticacion: AutenticacionService,
    private readonly registroCliente: RegistroClienteService,
    private readonly googleAuth: GoogleAuthService,
  ) {}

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

  @Publico()
  @Throttle(LIMITE_INGRESOS)
  @HttpCode(200)
  @Post('panel/google')
  iniciarSesionEnPanelConGoogle(
    @Body() datos: IniciarSesionGoogleDto,
  ): Promise<RespuestaSesion> {
    return this.googleAuth.iniciarSesion(datos.credencial, 'panel');
  }

  @Publico()
  @Throttle(LIMITE_INGRESOS)
  @HttpCode(200)
  @Post('tienda/google')
  iniciarSesionEnTiendaConGoogle(
    @Body() datos: IniciarSesionGoogleDto,
  ): Promise<RespuestaSesion> {
    return this.googleAuth.iniciarSesion(datos.credencial, 'tienda');
  }

  @Publico()
  @Throttle(LIMITE_REGISTROS)
  @Post('tienda/registro')
  registrarCliente(
    @Body() datos: RegistrarClienteDto,
  ): Promise<RespuestaRegistro> {
    return this.registroCliente.registrar(datos);
  }

  @Publico()
  @Throttle(LIMITE_REGISTROS)
  @HttpCode(200)
  @Post('tienda/verificar-correo')
  verificarCorreo(@Body() datos: VerificarCorreoDto): Promise<RespuestaSesion> {
    return this.registroCliente.verificarCorreo(datos.token);
  }

  @Publico()
  @Throttle(LIMITE_REGISTROS)
  @HttpCode(200)
  @Post('tienda/reenviar-verificacion')
  reenviarVerificacion(
    @Body() datos: ReenviarVerificacionDto,
  ): Promise<{ mensaje: string }> {
    return this.registroCliente.reenviarVerificacion(datos.email);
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
    return this.autenticacion.obtenerPerfil(
      usuario.id,
      usuario.cambioObligatorio,
    );
  }
}
