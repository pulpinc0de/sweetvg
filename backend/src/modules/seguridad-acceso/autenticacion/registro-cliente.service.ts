import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { hashearContrasena } from '../../../common/utils/contrasena';
import { normalizarEmail } from '../../../common/utils/email';
import { hashearToken } from '../../../common/utils/hash-token';
import type { Configuracion } from '../../../config/configuracion';
import { CorreoService } from '../../../integraciones/correo/correo.service';
import { plantillaVerificarCorreo } from '../../../integraciones/correo/plantillas/verificar-correo.plantilla';
import { EstadoCliente } from '../../clientes/entities/cliente.entity';
import { ClientesService } from '../../clientes/clientes.service';
import type { Persona } from '../empleados/entities/persona.entity';
import { NombreRol } from '../empleados/entities/rol.entity';
import type { Usuario } from '../empleados/entities/usuario.entity';
import { PersonasService } from '../empleados/personas.service';
import { UsuariosService } from '../empleados/usuarios.service';
import type { RegistrarClienteDto } from './dto/registrar-cliente.dto';
import type { RespuestaRegistro } from './dto/respuesta-registro.dto';
import type { RespuestaSesion } from './dto/respuesta-sesion.dto';
import { SesionesService } from './sesiones.service';

const MINUTOS_DE_VALIDEZ_DEL_ENLACE = 30;
const PROPOSITO_VERIFICACION = 'verificar-correo';

const MENSAJE_VERIFICACION_PENDIENTE =
  'Te enviamos un correo para confirmar tu dirección. Abrí el enlace para terminar el registro.';
const MENSAJE_REENVIO =
  'Si hay un registro pendiente con ese correo, te enviamos un enlace nuevo.';

/**
 * Registro de clientes desde la tienda online. Si el correo ya figura en un perfil cargado en el
 * local, no se crea otro cliente: se vincula la cuenta nueva a ese perfil una vez que su dueño
 * confirma el correo.
 */
@Injectable()
export class RegistroClienteService {
  private readonly logger = new Logger(RegistroClienteService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly dataSource: DataSource,
    private readonly personas: PersonasService,
    private readonly usuarios: UsuariosService,
    private readonly clientes: ClientesService,
    private readonly sesiones: SesionesService,
    private readonly jwt: JwtService,
    private readonly correo: CorreoService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  async registrar(datos: RegistrarClienteDto): Promise<RespuestaRegistro> {
    const email = normalizarEmail(datos.email);
    const personaConEmail = await this.personas.buscarPorEmail(email);
    const personaConTelefono = await this.personas.buscarPorTelefono(
      datos.telefono,
    );

    if (!personaConEmail) {
      if (personaConTelefono) throw telefonoDeOtroCliente();
      return this.crearClienteNuevo(datos, email);
    }

    // El correo ya existe: solo se puede vincular a un cliente activo que aún no tenga cuenta
    // (o cuya cuenta esté esperando la confirmación del correo).
    const cliente = await this.clientes.buscarPorPersonaId(personaConEmail.id);
    const cuenta = await this.usuarios.buscarPorPersonaId(personaConEmail.id);
    const cuentaPendiente =
      cuenta !== null &&
      (await this.usuarios.estaPendienteDeVerificacion(cuenta.id));
    if (
      cliente?.estado !== EstadoCliente.Activo ||
      (cuenta !== null && !cuentaPendiente)
    ) {
      throw correoYaRegistrado();
    }
    if (personaConTelefono && personaConTelefono.id !== personaConEmail.id) {
      throw telefonoDeOtroCliente();
    }

    await this.iniciarVinculacion(
      datos,
      personaConEmail,
      cuentaPendiente ? cuenta : null,
    );
    return {
      verificacionPendiente: true,
      mensaje: MENSAJE_VERIFICACION_PENDIENTE,
    };
  }

  /** Confirma el correo con el enlace recibido, activa la cuenta e inicia la sesión. */
  async verificarCorreo(token: string): Promise<RespuestaSesion> {
    const usuarioId = await this.leerUsuarioDelToken(token);
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    const cliente = usuario
      ? await this.clientes.buscarPorPersonaId(usuario.persona.id)
      : null;
    if (!usuario || cliente?.estado !== EstadoCliente.Activo) {
      throw enlaceInvalido();
    }
    if (
      !(await this.usuarios.activarConToken(usuario.id, hashearToken(token)))
    ) {
      throw enlaceInvalido();
    }
    usuario.activo = true;
    return this.sesiones.abrirSesion(usuario);
  }

  /** Envía un enlace nuevo a una cuenta pendiente. Responde lo mismo exista o no el registro. */
  async reenviarVerificacion(
    emailIngresado: string,
  ): Promise<{ mensaje: string }> {
    const persona = await this.personas.buscarPorEmail(
      normalizarEmail(emailIngresado),
    );
    const cuenta = persona
      ? await this.usuarios.buscarPorPersonaId(persona.id)
      : null;
    const cliente = persona
      ? await this.clientes.buscarPorPersonaId(persona.id)
      : null;
    if (
      persona &&
      cuenta &&
      cliente?.estado === EstadoCliente.Activo &&
      (await this.usuarios.estaPendienteDeVerificacion(cuenta.id))
    ) {
      try {
        const { token, verificacion } = await this.emitirToken(cuenta.id);
        await this.usuarios.guardarTokenDeUnSoloUso(cuenta.id, verificacion);
        await this.enviarEnlace(persona, token);
      } catch (error) {
        // Se responde igual para no revelar qué correos tienen un registro pendiente.
        this.logger.error(
          `No se pudo reenviar la verificación: ${String(error)}`,
        );
      }
    }
    return { mensaje: MENSAJE_REENVIO };
  }

  private async crearClienteNuevo(
    datos: RegistrarClienteDto,
    email: string,
  ): Promise<RespuestaRegistro> {
    const rol = await this.usuarios.buscarRol(NombreRol.Cliente);
    const contrasenaHash = await hashearContrasena(datos.contrasena);

    const usuario = await this.dataSource.transaction(async (manager) => {
      const persona = await this.personas.crear(
        {
          nombre: datos.nombre,
          apellido: datos.apellido,
          telefono: datos.telefono,
          email,
        },
        manager,
      );
      await this.clientes.crearDesdeTiendaOnline(persona.id, manager);
      return this.usuarios.crearCuenta(
        { persona, rol, contrasenaHash, activo: true },
        manager,
      );
    });

    return {
      verificacionPendiente: false,
      sesion: await this.sesiones.abrirSesion(usuario),
    };
  }

  private async iniciarVinculacion(
    datos: RegistrarClienteDto,
    persona: Persona,
    cuentaPendiente: Usuario | null,
  ): Promise<void> {
    const contrasenaHash = await hashearContrasena(datos.contrasena);

    let token: string;
    if (cuentaPendiente) {
      const emitido = await this.emitirToken(cuentaPendiente.id);
      await this.usuarios.guardarTokenDeUnSoloUso(
        cuentaPendiente.id,
        emitido.verificacion,
        contrasenaHash,
      );
      token = emitido.token;
    } else {
      const rol = await this.usuarios.buscarRol(NombreRol.Cliente);
      // La cuenta nace ya con su token: nunca queda una cuenta inactiva sin enlace de verificación.
      token = await this.dataSource.transaction(async (manager) => {
        // No se pisan los datos del perfil del local: solo se completa el teléfono si faltaba.
        if (!persona.telefono) {
          await this.personas.actualizarTelefono(
            persona.id,
            datos.telefono,
            manager,
          );
        }
        const cuenta = await this.usuarios.crearCuenta(
          { persona, rol, contrasenaHash, activo: false },
          manager,
        );
        const emitido = await this.emitirToken(cuenta.id);
        await this.usuarios.guardarTokenDeUnSoloUso(
          cuenta.id,
          emitido.verificacion,
          undefined,
          manager,
        );
        return emitido.token;
      });
    }
    await this.enviarEnlace(persona, token);
  }

  private async emitirToken(usuarioId: string) {
    const token = await this.jwt.signAsync(
      { sub: usuarioId, proposito: PROPOSITO_VERIFICACION, jti: randomUUID() },
      { expiresIn: MINUTOS_DE_VALIDEZ_DEL_ENLACE * 60 },
    );
    const verificacion = {
      tokenHash: hashearToken(token),
      expira: new Date(Date.now() + MINUTOS_DE_VALIDEZ_DEL_ENLACE * 60_000),
    };
    return { token, verificacion };
  }

  private async leerUsuarioDelToken(token: string): Promise<string> {
    try {
      const payload = await this.jwt.verifyAsync<{
        sub: string;
        proposito?: string;
      }>(token);
      if (payload.proposito !== PROPOSITO_VERIFICACION) throw enlaceInvalido();
      return payload.sub;
    } catch {
      throw enlaceInvalido();
    }
  }

  private async enviarEnlace(persona: Persona, token: string): Promise<void> {
    const enlace = `${this.urlFrontend}/verificar-correo?token=${encodeURIComponent(token)}`;
    await this.correo.enviar(
      plantillaVerificarCorreo({
        para: persona.email as string,
        nombre: persona.nombre,
        enlace,
        minutosDeValidez: MINUTOS_DE_VALIDEZ_DEL_ENLACE,
      }),
    );
  }
}

function correoYaRegistrado(): ErrorDeCampo {
  return new ErrorDeCampo(
    'email',
    'El correo electrónico ingresado ya pertenece a una cuenta existente.',
    409,
  );
}

function telefonoDeOtroCliente(): ErrorDeCampo {
  return new ErrorDeCampo(
    'telefono',
    'El número de teléfono ingresado ya pertenece a otro cliente. Si ya sos cliente del local, comunicate con la pastelería.',
    409,
  );
}

function enlaceInvalido(): ErrorDeNegocio {
  return new ErrorDeNegocio(
    'El enlace venció o ya fue utilizado. Podés pedir uno nuevo.',
    410,
  );
}
