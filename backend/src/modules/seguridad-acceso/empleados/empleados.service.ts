import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Brackets,
  DataSource,
  EntityManager,
  In,
  Not,
  Repository,
} from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import {
  generarContrasenaProvisoria,
  hashearContrasena,
} from '../../../common/utils/contrasena';
import { normalizarEmail } from '../../../common/utils/email';
import { fechaLocalISO } from '../../../common/utils/fechas';
import {
  LIMITE_POR_DEFECTO,
  Pagina,
  escaparBusqueda,
  registrosASaltear,
} from '../../../common/utils/paginacion';
import { CorreoService } from '../../../integraciones/correo/correo.service';
import { plantillaCuentaReactivada } from '../../../integraciones/correo/plantillas/cuenta-reactivada.plantilla';
import { plantillaContrasenaProvisoria } from '../../../integraciones/correo/plantillas/contrasena-provisoria.plantilla';
import type { BuscarEmpleadosDto } from './dto/buscar-empleados.dto';
import type { CrearEmpleadoDto } from './dto/crear-empleado.dto';
import type { ModificarEmpleadoDto } from './dto/modificar-empleado.dto';
import type {
  EmpleadoFicha,
  EmpleadoResumen,
} from './dto/respuesta-empleado.dto';
import { Empleado, EstadoEmpleado } from './entities/empleado.entity';
import { Persona } from './entities/persona.entity';
import { NombreRol, Rol } from './entities/rol.entity';
import { OrigenAuth, Usuario } from './entities/usuario.entity';
import { PersonasService } from './personas.service';
import { UsuariosService } from './usuarios.service';

const MENSAJE_UNICO_ADMINISTRADOR_ROL =
  'No es posible cambiar el rol de la única cuenta Administrador. Asigne ese rol a otro usuario antes de continuar.';
const MENSAJE_UNICO_ADMINISTRADOR_BAJA =
  'No es posible desactivar la única cuenta con rol Administrador. Asigne ese rol a otro usuario antes de continuar.';
const MENSAJE_YA_DESACTIVADA = 'La cuenta ya está desactivada.';
const MENSAJE_YA_ACTIVA = 'La cuenta ya está activa.';

interface EmpleadoConCuenta {
  empleado: Empleado;
  usuario: Usuario;
}

/**
 * Gestión de las cuentas del panel interno (Administrador y Empleado). Garantiza que el sistema
 * nunca se quede sin un Administrador activo.
 */
@Injectable()
export class EmpleadosService {
  constructor(
    @InjectRepository(Empleado)
    private readonly empleados: Repository<Empleado>,
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
    private readonly dataSource: DataSource,
    private readonly personas: PersonasService,
    private readonly usuariosService: UsuariosService,
    private readonly correo: CorreoService,
  ) {}

  async registrar(datos: CrearEmpleadoDto): Promise<EmpleadoFicha> {
    const email = normalizarEmail(datos.email);
    await this.exigirCorreoLibre(email);
    const contrasenaHash = await hashearContrasena(datos.contrasenaProvisoria);

    const id = await this.dataSource.transaction(async (manager) => {
      const rol = await manager
        .getRepository(Rol)
        .findOneByOrFail({ nombre: datos.rol });
      const personas = manager.getRepository(Persona);
      const persona = await personas.save(
        personas.create({
          nombre: datos.nombre,
          apellido: datos.apellido,
          telefono: null,
          email,
        }),
      );
      const cuentas = manager.getRepository(Usuario);
      await cuentas.save(
        cuentas.create({
          persona,
          rol,
          contrasena: contrasenaHash,
          activo: true,
          origenAuth: OrigenAuth.Credenciales,
        }),
      );
      const empleados = manager.getRepository(Empleado);
      await empleados.save(
        empleados.create({
          id: persona.id,
          estado: EstadoEmpleado.Activo,
          fechaAlta: fechaLocalISO(),
          primerLogin: true,
        }),
      );
      return persona.id;
    });
    return this.obtener(id);
  }

  async buscar(filtros: BuscarEmpleadosDto): Promise<Pagina<EmpleadoResumen>> {
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? LIMITE_POR_DEFECTO;

    const consulta = this.empleados
      .createQueryBuilder('empleado')
      .innerJoinAndSelect('empleado.persona', 'persona');
    if (filtros.estado) {
      consulta.andWhere('empleado.estado = :estado', {
        estado: filtros.estado,
      });
    }
    if (filtros.busqueda) {
      consulta.andWhere(
        new Brackets((condiciones) =>
          condiciones
            .where('persona.nombre ILIKE :texto')
            .orWhere('persona.apellido ILIKE :texto')
            .orWhere('persona.email ILIKE :texto')
            .orWhere(
              "(persona.nombre || ' ' || persona.apellido) ILIKE :texto",
            ),
        ),
        { texto: `%${escaparBusqueda(filtros.busqueda)}%` },
      );
    }
    const [filas, total] = await consulta
      .orderBy('persona.apellido', 'ASC')
      .addOrderBy('persona.nombre', 'ASC')
      .skip(registrosASaltear(pagina, limite))
      .take(limite)
      .getManyAndCount();

    const cuentas = filas.length
      ? await this.usuarios.find({
          where: { persona: { id: In(filas.map((fila) => fila.id)) } },
          relations: { persona: true },
        })
      : [];
    const cuentaPorPersona = new Map(
      cuentas.map((cuenta) => [cuenta.persona.id, cuenta]),
    );

    const items = filas.flatMap((empleado) => {
      const usuario = cuentaPorPersona.get(empleado.id);
      return usuario ? [this.armarResumen(empleado, usuario)] : [];
    });
    return { items, total, pagina, limite };
  }

  async obtener(id: string): Promise<EmpleadoFicha> {
    const { empleado, usuario } = await this.cargar(id);
    return this.armarFicha(empleado, usuario);
  }

  async modificar(
    id: string,
    cambios: ModificarEmpleadoDto,
  ): Promise<EmpleadoFicha> {
    const hayCambios = Object.values(cambios).some(
      (valor) => valor !== undefined,
    );
    if (!hayCambios) {
      throw new ErrorDeNegocio(
        'No hay cambios para guardar.',
        400,
        'DATOS_INVALIDOS',
      );
    }

    const email =
      cambios.email === undefined ? undefined : normalizarEmail(cambios.email);
    if (email !== undefined) await this.exigirCorreoLibre(email, id);

    const contrasenaProvisoria = cambios.restablecerContrasena
      ? generarContrasenaProvisoria()
      : null;
    const contrasenaHash = contrasenaProvisoria
      ? await hashearContrasena(contrasenaProvisoria)
      : null;

    await this.dataSource.transaction(async (manager) => {
      // Las operaciones que tocan a los Administradores se hacen de a una, para que dos
      // pedidos simultáneos no puedan dejar al sistema sin ninguno.
      await this.bloquearAdministradores(manager);
      const { usuario } = await this.cargar(id, manager);

      if (contrasenaHash && !usuario.activo) {
        throw new ErrorDeNegocio(
          'No se puede restablecer la contraseña de una cuenta desactivada.',
          409,
        );
      }

      const cambiaRol = cambios.rol && cambios.rol !== usuario.rol.nombre;
      if (
        cambiaRol &&
        (await this.esUnicoAdministradorActivo(usuario, manager))
      ) {
        throw new ErrorDeNegocio(MENSAJE_UNICO_ADMINISTRADOR_ROL, 409);
      }

      const datosPersona = {
        ...(cambios.nombre !== undefined && { nombre: cambios.nombre }),
        ...(cambios.apellido !== undefined && { apellido: cambios.apellido }),
        ...(email !== undefined && { email }),
      };
      if (Object.keys(datosPersona).length > 0) {
        await manager.getRepository(Persona).update(id, datosPersona);
      }
      if (cambiaRol) {
        const rol = await manager
          .getRepository(Rol)
          .findOneByOrFail({ nombre: cambios.rol });
        await manager.getRepository(Usuario).update(usuario.id, { rol });
      }

      if (contrasenaHash && contrasenaProvisoria) {
        await manager.getRepository(Usuario).update(usuario.id, {
          contrasena: contrasenaHash,
          tokenRecuperacion: null,
          fechaExpiracionToken: null,
          intentosFallidos: 0,
          bloqueadoHasta: null,
        });
        await manager.getRepository(Empleado).update(id, { primerLogin: true });
        await this.usuariosService.cerrarSesionesDeUsuario(
          usuario.id,
          undefined,
          manager,
        );
        // Se envía antes de confirmar: si el correo falla, no queda una contraseña que nadie conoce.
        await this.correo.enviar(
          plantillaContrasenaProvisoria({
            para: email ?? (usuario.persona.email as string),
            nombre: cambios.nombre ?? usuario.persona.nombre,
            contrasena: contrasenaProvisoria,
          }),
        );
      }
    });
    return this.obtener(id);
  }

  async desactivar(id: string): Promise<EmpleadoFicha> {
    await this.dataSource.transaction(async (manager) => {
      await this.bloquearAdministradores(manager);
      const { usuario } = await this.cargar(id, manager);

      if (!usuario.activo) {
        throw new ErrorDeNegocio(MENSAJE_YA_DESACTIVADA, 409);
      }
      if (await this.esUnicoAdministradorActivo(usuario, manager)) {
        throw new ErrorDeNegocio(MENSAJE_UNICO_ADMINISTRADOR_BAJA, 409);
      }

      await manager.getRepository(Usuario).update(usuario.id, {
        activo: false,
        tokenRecuperacion: null,
        fechaExpiracionToken: null,
      });
      await manager.getRepository(Empleado).update(id, {
        estado: EstadoEmpleado.Inactivo,
        fechaBaja: fechaLocalISO(),
      });
      await this.usuariosService.cerrarSesionesDeUsuario(
        usuario.id,
        undefined,
        manager,
      );
    });
    return this.obtener(id);
  }

  /**
   * Devuelve el acceso a una cuenta dada de baja. Como estuvo un tiempo fuera de uso, la contraseña
   * anterior deja de servir: se genera una provisoria nueva, se envía por correo y se exige cambiarla.
   */
  async reactivar(id: string): Promise<EmpleadoFicha> {
    const contrasenaProvisoria = generarContrasenaProvisoria();
    const contrasenaHash = await hashearContrasena(contrasenaProvisoria);

    await this.dataSource.transaction(async (manager) => {
      const { usuario } = await this.cargar(id, manager);
      if (usuario.activo) throw new ErrorDeNegocio(MENSAJE_YA_ACTIVA, 409);

      // La condición `activo = false` evita que dos pedidos simultáneos pisen la contraseña del otro.
      const reactivada = await manager.getRepository(Usuario).update(
        { id: usuario.id, activo: false },
        {
          activo: true,
          contrasena: contrasenaHash,
          tokenRecuperacion: null,
          fechaExpiracionToken: null,
          intentosFallidos: 0,
          bloqueadoHasta: null,
        },
      );
      if (!reactivada.affected) {
        throw new ErrorDeNegocio(MENSAJE_YA_ACTIVA, 409);
      }
      await manager.getRepository(Empleado).update(id, {
        estado: EstadoEmpleado.Activo,
        fechaBaja: null,
        primerLogin: true,
      });
      // Se envía antes de confirmar: si el correo falla, no queda una contraseña que nadie conoce.
      await this.correo.enviar(
        plantillaCuentaReactivada({
          para: usuario.persona.email as string,
          nombre: usuario.persona.nombre,
          contrasena: contrasenaProvisoria,
        }),
      );
    });
    return this.obtener(id);
  }

  private async cargar(
    id: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<EmpleadoConCuenta> {
    const empleado = await manager
      .getRepository(Empleado)
      .findOne({ where: { id }, relations: { persona: true } });
    const usuario = empleado
      ? await manager.getRepository(Usuario).findOne({
          where: { persona: { id } },
          relations: { persona: true },
        })
      : null;
    if (!empleado || !usuario) {
      throw new ErrorDeNegocio(
        'No encontramos al empleado.',
        404,
        'NO_ENCONTRADO',
      );
    }
    return { empleado, usuario };
  }

  /** Un correo solo puede pertenecer a una persona del sistema (empleado o cliente). */
  private async exigirCorreoLibre(
    email: string,
    personaPropiaId?: string,
  ): Promise<void> {
    const existente = await this.personas.buscarPorEmail(email);
    if (existente && existente.id !== personaPropiaId) {
      throw new ErrorDeCampo(
        'email',
        'El correo electrónico ya pertenece a otro usuario del sistema.',
        409,
      );
    }
  }

  private bloquearAdministradores(manager: EntityManager): Promise<Rol | null> {
    return manager.getRepository(Rol).findOne({
      where: { nombre: NombreRol.Administrador },
      lock: { mode: 'pessimistic_write' },
    });
  }

  /** Verdadero si la cuenta es Administrador activo y no hay otro que lo reemplace. */
  private async esUnicoAdministradorActivo(
    usuario: Usuario,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<boolean> {
    if (usuario.rol.nombre !== NombreRol.Administrador || !usuario.activo) {
      return false;
    }
    const otros = await manager.getRepository(Usuario).countBy({
      rol: { nombre: NombreRol.Administrador },
      activo: true,
      id: Not(usuario.id),
    });
    return otros === 0;
  }

  private armarResumen(empleado: Empleado, usuario: Usuario): EmpleadoResumen {
    return {
      id: empleado.id,
      nombre: empleado.persona.nombre,
      apellido: empleado.persona.apellido,
      email: empleado.persona.email,
      rol: usuario.rol.nombre,
      estado: empleado.estado,
    };
  }

  private async armarFicha(
    empleado: Empleado,
    usuario: Usuario,
  ): Promise<EmpleadoFicha> {
    const esUnico = await this.esUnicoAdministradorActivo(usuario);
    return {
      ...this.armarResumen(empleado, usuario),
      fechaAlta: empleado.fechaAlta,
      fechaBaja: empleado.fechaBaja,
      ultimoAcceso: usuario.ultimoAcceso,
      debeCambiarContrasena: empleado.primerLogin,
      restricciones: {
        desactivar: esUnico
          ? MENSAJE_UNICO_ADMINISTRADOR_BAJA
          : usuario.activo
            ? null
            : MENSAJE_YA_DESACTIVADA,
        cambiarRol: esUnico ? MENSAJE_UNICO_ADMINISTRADOR_ROL : null,
        reactivar: usuario.activo ? MENSAJE_YA_ACTIVA : null,
      },
    };
  }
}
