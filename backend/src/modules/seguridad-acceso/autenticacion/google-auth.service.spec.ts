import type { DataSource, EntityManager } from 'typeorm';
import type { GoogleService } from '../../../integraciones/google/google.service';
import type { ClientesService } from '../../clientes/clientes.service';
import type { Cliente } from '../../clientes/entities/cliente.entity';
import type { Persona } from '../empleados/entities/persona.entity';
import type { Rol } from '../empleados/entities/rol.entity';
import type { Usuario } from '../empleados/entities/usuario.entity';
import type { PersonasService } from '../empleados/personas.service';
import type { UsuariosService } from '../empleados/usuarios.service';
import { GoogleAuthService } from './google-auth.service';
import type { SesionesService } from './sesiones.service';

const rol = (nombre: Rol['nombre']) =>
  ({ id: 'r', nombre, descripcion: '' }) as Rol;
const persona = {
  id: 'p1',
  nombre: 'Ana',
  apellido: 'Paz',
  telefono: null,
  email: 'ana@gmail.com',
} as Persona;
const cuenta = (nombre: Rol['nombre'], activo = true) =>
  ({ id: 'u1', persona, rol: rol(nombre), activo }) as Usuario;

describe('GoogleAuthService', () => {
  let google: jest.Mocked<Pick<GoogleService, 'validarCredencial'>>;
  let personas: jest.Mocked<Pick<PersonasService, 'buscarPorEmail' | 'crear'>>;
  let usuarios: jest.Mocked<
    Pick<
      UsuariosService,
      | 'buscarPorPersonaId'
      | 'buscarRol'
      | 'crearCuenta'
      | 'estaPendienteDeVerificacion'
    >
  >;
  let clientes: jest.Mocked<
    Pick<ClientesService, 'buscarPorPersonaId' | 'crearDesdeTiendaOnline'>
  >;
  let sesiones: jest.Mocked<Pick<SesionesService, 'abrirSesion'>>;
  let servicio: GoogleAuthService;

  beforeEach(() => {
    google = {
      validarCredencial: jest.fn().mockResolvedValue({
        email: ' Ana@Gmail.com ',
        nombre: 'Ana',
        apellido: 'Paz',
      }),
    };
    personas = {
      buscarPorEmail: jest.fn().mockResolvedValue(null),
      crear: jest.fn().mockResolvedValue(persona),
    };
    usuarios = {
      buscarPorPersonaId: jest.fn().mockResolvedValue(null),
      buscarRol: jest.fn().mockResolvedValue(rol('Cliente')),
      crearCuenta: jest.fn().mockResolvedValue(cuenta('Cliente')),
      estaPendienteDeVerificacion: jest.fn().mockResolvedValue(false),
    };
    clientes = {
      buscarPorPersonaId: jest
        .fn()
        .mockResolvedValue({ id: 'p1', estado: 'Activo' } as Cliente),
      crearDesdeTiendaOnline: jest.fn().mockResolvedValue(undefined),
    };
    sesiones = { abrirSesion: jest.fn().mockResolvedValue({ token: 'jwt' }) };
    const dataSource = {
      transaction: jest.fn((accion: (m: EntityManager) => unknown) =>
        accion({} as EntityManager),
      ),
    } as unknown as DataSource;

    servicio = new GoogleAuthService(
      google as unknown as GoogleService,
      dataSource,
      personas as unknown as PersonasService,
      usuarios as unknown as UsuariosService,
      clientes as unknown as ClientesService,
      sesiones as unknown as SesionesService,
    );
  });

  describe('correo desconocido', () => {
    it('en la tienda da de alta un cliente nuevo con cuenta de Google, sin contraseña', async () => {
      await expect(servicio.iniciarSesion('cred', 'tienda')).resolves.toEqual({
        token: 'jwt',
      });

      expect(personas.buscarPorEmail).toHaveBeenCalledWith('ana@gmail.com');
      expect(personas.crear).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'ana@gmail.com', telefono: null }),
        expect.anything(),
      );
      expect(clientes.crearDesdeTiendaOnline).toHaveBeenCalledWith(
        'p1',
        expect.anything(),
      );
      expect(usuarios.crearCuenta).toHaveBeenCalledWith(
        expect.objectContaining({
          contrasenaHash: null,
          activo: true,
          origenAuth: 'Google',
        }),
        expect.anything(),
      );
    });

    it('en el panel interno rechaza el acceso y no crea nada', async () => {
      await expect(
        servicio.iniciarSesion('cred', 'panel'),
      ).rejects.toMatchObject({
        mensaje:
          'Esa cuenta de Google no está habilitada para ingresar por acá.',
      });
      expect(personas.crear).not.toHaveBeenCalled();
      expect(usuarios.crearCuenta).not.toHaveBeenCalled();
    });
  });

  describe('cuenta existente', () => {
    beforeEach(() => {
      personas.buscarPorEmail.mockResolvedValue(persona);
    });

    it.each([
      ['Administrador', 'panel'],
      ['Empleado', 'panel'],
      ['Cliente', 'tienda'],
    ] as const)(
      'un %s ingresa por %s con su rol',
      async (nombre, superficie) => {
        usuarios.buscarPorPersonaId.mockResolvedValue(cuenta(nombre));
        await expect(
          servicio.iniciarSesion('cred', superficie),
        ).resolves.toEqual({ token: 'jwt' });
        expect(usuarios.crearCuenta).not.toHaveBeenCalled();
        // La sesión se marca como abierta con Google: no exige cambiar la contraseña provisoria.
        expect(sesiones.abrirSesion).toHaveBeenCalledWith(
          expect.anything(),
          expect.any(Date),
          true,
        );
      },
    );

    it.each([
      ['Cliente', 'panel'],
      ['Empleado', 'tienda'],
      ['Administrador', 'tienda'],
    ] as const)(
      'un %s no puede ingresar por %s',
      async (nombre, superficie) => {
        usuarios.buscarPorPersonaId.mockResolvedValue(cuenta(nombre));
        await expect(
          servicio.iniciarSesion('cred', superficie),
        ).rejects.toMatchObject({
          codigo: 'REGLA_DE_NEGOCIO',
        });
        expect(sesiones.abrirSesion).not.toHaveBeenCalled();
      },
    );

    it('una cuenta inactiva recibe el aviso de suspensión', async () => {
      usuarios.buscarPorPersonaId.mockResolvedValue(cuenta('Empleado', false));
      await expect(
        servicio.iniciarSesion('cred', 'panel'),
      ).rejects.toMatchObject({
        codigo: 'SIN_PERMISO',
        mensaje: expect.stringContaining('suspendido'),
      });
    });

    it('una cuenta que espera la confirmación del correo recibe el aviso para confirmarlo', async () => {
      usuarios.buscarPorPersonaId.mockResolvedValue(cuenta('Cliente', false));
      usuarios.estaPendienteDeVerificacion.mockResolvedValue(true);
      await expect(
        servicio.iniciarSesion('cred', 'tienda'),
      ).rejects.toMatchObject({
        mensaje: expect.stringContaining('confirmar tu correo'),
      });
    });
  });

  describe('cliente cargado en el local sin cuenta', () => {
    beforeEach(() => {
      personas.buscarPorEmail.mockResolvedValue(persona);
    });

    it('en la tienda se le crea la cuenta sobre su mismo perfil, sin duplicar el cliente', async () => {
      await servicio.iniciarSesion('cred', 'tienda');
      expect(personas.crear).not.toHaveBeenCalled();
      expect(clientes.crearDesdeTiendaOnline).not.toHaveBeenCalled();
      expect(usuarios.crearCuenta).toHaveBeenCalledWith(
        expect.objectContaining({
          persona,
          origenAuth: 'Google',
          activo: true,
        }),
        expect.anything(),
      );
    });

    it('si el cliente está dado de baja no entra', async () => {
      clientes.buscarPorPersonaId.mockResolvedValue({
        id: 'p1',
        estado: 'Inactivo',
      } as Cliente);
      await expect(
        servicio.iniciarSesion('cred', 'tienda'),
      ).rejects.toMatchObject({
        mensaje: expect.stringContaining('suspendido'),
      });
      expect(usuarios.crearCuenta).not.toHaveBeenCalled();
    });

    it('en el panel interno no se le crea cuenta', async () => {
      await expect(
        servicio.iniciarSesion('cred', 'panel'),
      ).rejects.toBeDefined();
      expect(usuarios.crearCuenta).not.toHaveBeenCalled();
    });

    it('si el correo es de una persona que no es cliente no se le crea cuenta', async () => {
      clientes.buscarPorPersonaId.mockResolvedValue(null);
      await expect(
        servicio.iniciarSesion('cred', 'tienda'),
      ).rejects.toBeDefined();
      expect(usuarios.crearCuenta).not.toHaveBeenCalled();
    });
  });

  it('si Google rechaza el token no se consulta ni se crea nada', async () => {
    google.validarCredencial.mockRejectedValue(new Error('token inválido'));
    await expect(servicio.iniciarSesion('cred', 'tienda')).rejects.toThrow(
      'token inválido',
    );
    expect(personas.buscarPorEmail).not.toHaveBeenCalled();
  });
});
