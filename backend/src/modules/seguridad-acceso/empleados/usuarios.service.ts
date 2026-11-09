import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Empleado } from './entities/empleado.entity';
import { EstadoSesion, Sesion } from './entities/sesion.entity';
import { Usuario } from './entities/usuario.entity';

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
  ) {}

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
