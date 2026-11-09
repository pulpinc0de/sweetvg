import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { normalizarEmail } from '../../../common/utils/email';
import { GoogleService } from '../../../integraciones/google/google.service';
import { ClientesService } from '../../clientes/clientes.service';
import { EstadoCliente } from '../../clientes/entities/cliente.entity';
import { NombreRol } from '../empleados/entities/rol.entity';
import { OrigenAuth } from '../empleados/entities/usuario.entity';
import type { Usuario } from '../empleados/entities/usuario.entity';
import { PersonasService } from '../empleados/personas.service';
import { UsuariosService } from '../empleados/usuarios.service';
import {
  Superficie,
  cuentaSuspendida,
  errorDeCuentaInactiva,
  puedeIngresarPor,
} from './acceso';
import type { RespuestaSesion } from './dto/respuesta-sesion.dto';
import { SesionesService } from './sesiones.service';

/**
 * Ingreso con Google. Google certifica el correo; el sistema decide si esa persona puede entrar:
 * - Cuenta existente (cliente, empleado o administrador): entra con su rol, si está activa.
 * - Cliente cargado en el local sin cuenta: se le crea la cuenta (Google ya verificó el correo).
 * - Correo desconocido: en la tienda se da de alta un cliente nuevo; en el panel se rechaza.
 */
@Injectable()
export class GoogleAuthService {
  constructor(
    private readonly google: GoogleService,
    private readonly dataSource: DataSource,
    private readonly personas: PersonasService,
    private readonly usuarios: UsuariosService,
    private readonly clientes: ClientesService,
    private readonly sesiones: SesionesService,
  ) {}

  async iniciarSesion(
    credencial: string,
    superficie: Superficie,
  ): Promise<RespuestaSesion> {
    const identidad = await this.google.validarCredencial(credencial);
    const email = normalizarEmail(identidad.email);
    const persona = await this.personas.buscarPorEmail(email);
    const cuenta = persona
      ? await this.usuarios.buscarPorPersonaId(persona.id)
      : null;

    if (cuenta) {
      if (!cuenta.activo) {
        throw await errorDeCuentaInactiva(this.usuarios, cuenta);
      }
      if (!puedeIngresarPor(superficie, cuenta.rol.nombre)) {
        throw cuentaNoHabilitada();
      }
      return this.sesiones.abrirSesion(cuenta, new Date(), true);
    }

    // Sin cuenta: solo la tienda online puede crearla.
    if (superficie !== 'tienda') throw cuentaNoHabilitada();

    if (persona) {
      const cliente = await this.clientes.buscarPorPersonaId(persona.id);
      if (!cliente) throw cuentaNoHabilitada();
      if (cliente.estado !== EstadoCliente.Activo) throw cuentaSuspendida();
    }

    const rol = await this.usuarios.buscarRol(NombreRol.Cliente);
    const nueva: Usuario = await this.dataSource.transaction(
      async (manager) => {
        const titular =
          persona ??
          (await this.personas.crear(
            {
              nombre: identidad.nombre,
              apellido: identidad.apellido,
              telefono: null,
              email,
            },
            manager,
          ));
        if (!persona) {
          await this.clientes.crearDesdeTiendaOnline(titular.id, manager);
        }
        return this.usuarios.crearCuenta(
          {
            persona: titular,
            rol,
            contrasenaHash: null,
            activo: true,
            origenAuth: OrigenAuth.Google,
          },
          manager,
        );
      },
    );
    return this.sesiones.abrirSesion(nueva, new Date(), true);
  }
}

function cuentaNoHabilitada(): ErrorDeNegocio {
  return new ErrorDeNegocio(
    'Esa cuenta de Google no está habilitada para ingresar por acá.',
    401,
  );
}
