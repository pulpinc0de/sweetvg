import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Not, Repository } from 'typeorm';
import { Empleado } from './entities/empleado.entity';
import type { Persona } from './entities/persona.entity';
import { NombreRol, Rol } from './entities/rol.entity';
import { EstadoSesion, Sesion } from './entities/sesion.entity';
import { OrigenAuth, Usuario } from './entities/usuario.entity';

export interface DatosNuevaCuenta {
  persona: Persona;
  rol: Rol;
  /** Nulo si la cuenta solo ingresa con Google. */
  contrasenaHash: string | null;
  activo: boolean;
  origenAuth?: OrigenAuth;
  /** Solo si la cuenta queda pendiente de verificar el correo. */
  verificacion?: DatosVerificacion;
}

export interface DatosVerificacion {
  tokenHash: string;
  expira: Date;
}

export interface DatosNuevaSesion {
  id: string;
  usuarioId: string;
  tokenHash: string;
  fechaInicio: Date;
}

export type CambiosDeAcceso = Partial<
  Pick<
    Usuario,
    'intentosFallidos' | 'bloqueadoHasta' | 'ultimoAcceso' | 'activo'
  >
>;

/**
 * Acceso a los datos de cuentas y sesiones. Las demás partes del sistema
 * (autenticación, clientes) lo usan en lugar de tocar las tablas directamente.
 */
@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
    @InjectRepository(Sesion) private readonly sesiones: Repository<Sesion>,
    @InjectRepository(Empleado)
    private readonly empleados: Repository<Empleado>,
    @InjectRepository(Rol) private readonly roles: Repository<Rol>,
  ) {}

  buscarRol(nombre: NombreRol): Promise<Rol> {
    return this.roles.findOneByOrFail({ nombre });
  }

  buscarPorPersonaId(personaId: string): Promise<Usuario | null> {
    return this.usuarios.findOne({
      where: { persona: { id: personaId } },
      relations: { persona: true },
    });
  }

  /** Con `manager` participa de una transacción en curso. */
  crearCuenta(
    datos: DatosNuevaCuenta,
    manager?: EntityManager,
  ): Promise<Usuario> {
    const repositorio = manager?.getRepository(Usuario) ?? this.usuarios;
    return repositorio.save(
      repositorio.create({
        persona: datos.persona,
        rol: datos.rol,
        contrasena: datos.contrasenaHash,
        activo: datos.activo,
        origenAuth: datos.origenAuth ?? OrigenAuth.Credenciales,
        tokenRecuperacion: datos.verificacion?.tokenHash ?? null,
        fechaExpiracionToken: datos.verificacion?.expira ?? null,
      }),
    );
  }

  /**
   * Una cuenta creada al vincular un perfil presencial queda inactiva hasta que su dueño
   * confirme el correo: es inactiva y conserva un token de verificación.
   */
  estaPendienteDeVerificacion(usuarioId: string): Promise<boolean> {
    return this.usuarios.existsBy({
      id: usuarioId,
      activo: false,
      tokenRecuperacion: Not(IsNull()),
    });
  }

  /**
   * Guarda un token de verificación nuevo en una cuenta pendiente (el enlace anterior deja de servir).
   * Si se indica `contrasenaHash`, también reemplaza la contraseña.
   */
  async reiniciarVerificacion(
    usuarioId: string,
    verificacion: DatosVerificacion,
    contrasenaHash?: string,
    manager?: EntityManager,
  ): Promise<void> {
    const repositorio = manager?.getRepository(Usuario) ?? this.usuarios;
    await repositorio.update(usuarioId, {
      ...(contrasenaHash ? { contrasena: contrasenaHash } : {}),
      tokenRecuperacion: verificacion.tokenHash,
      fechaExpiracionToken: verificacion.expira,
    });
  }

  /**
   * Activa la cuenta si el token coincide, no venció y sigue pendiente. Es atómico, así que
   * un mismo enlace no puede usarse dos veces. Devuelve si se activó.
   */
  async activarConToken(
    usuarioId: string,
    tokenHash: string,
  ): Promise<boolean> {
    const resultado = await this.usuarios
      .createQueryBuilder()
      .update(Usuario)
      .set({
        activo: true,
        tokenRecuperacion: null,
        fechaExpiracionToken: null,
      })
      .where('id = :usuarioId', { usuarioId })
      .andWhere('activo = false')
      .andWhere('"tokenRecuperacion" = :tokenHash', { tokenHash })
      .andWhere('"fechaExpiracionToken" > now()')
      .execute();
    return (resultado.affected ?? 0) > 0;
  }

  /** Busca por correo e incluye el hash de la contraseña, que normalmente no se lee. */
  buscarPorEmailConCredenciales(email: string): Promise<Usuario | null> {
    return this.usuarios
      .createQueryBuilder('usuario')
      .addSelect('usuario.contrasena')
      .innerJoinAndSelect('usuario.persona', 'persona')
      .innerJoinAndSelect('usuario.rol', 'rol')
      .where('persona.email = :email', { email })
      .getOne();
  }

  buscarPorId(id: string): Promise<Usuario | null> {
    return this.usuarios.findOne({
      where: { id },
      relations: { persona: true },
    });
  }

  async actualizarAcceso(id: string, cambios: CambiosDeAcceso): Promise<void> {
    await this.usuarios.update(id, cambios);
  }

  /** Suma un intento fallido de forma atómica (aunque lleguen varios a la vez) y devuelve el total. */
  async sumarIntentoFallido(id: string): Promise<number> {
    const resultado = await this.usuarios
      .createQueryBuilder()
      .update(Usuario)
      .set({ intentosFallidos: () => '"intentosFallidos" + 1' })
      .where('id = :id', { id })
      .returning(['intentosFallidos'])
      .execute();
    return (resultado.raw as { intentosFallidos: number }[])[0]
      .intentosFallidos;
  }

  /** Un empleado con contraseña provisoria debe cambiarla antes de usar el panel. */
  debeCambiarContrasena(personaId: string): Promise<boolean> {
    return this.empleados.existsBy({ id: personaId, primerLogin: true });
  }

  async crearSesion(datos: DatosNuevaSesion): Promise<void> {
    await this.sesiones.insert({
      id: datos.id,
      usuario: { id: datos.usuarioId },
      token: datos.tokenHash,
      fechaInicio: datos.fechaInicio,
    });
  }

  buscarSesion(id: string): Promise<Sesion | null> {
    return this.sesiones.findOne({
      where: { id },
      relations: { usuario: { persona: true, rol: true } },
    });
  }

  async cerrarSesion(id: string): Promise<void> {
    await this.sesiones.update(
      { id, estado: EstadoSesion.Activa },
      { estado: EstadoSesion.Cerrada, fechaCierre: new Date() },
    );
  }
}
