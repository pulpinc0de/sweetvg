import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { DataSource, EntityManager } from 'typeorm';
import { hashearToken } from '../../../common/utils/hash-token';
import type { CorreoService } from '../../../integraciones/correo/correo.service';
import type { ClientesService } from '../../clientes/clientes.service';
import type { Cliente } from '../../clientes/entities/cliente.entity';
import type { Persona } from '../empleados/entities/persona.entity';
import type { Rol } from '../empleados/entities/rol.entity';
import type { Usuario } from '../empleados/entities/usuario.entity';
import type { PersonasService } from '../empleados/personas.service';
import type { UsuariosService } from '../empleados/usuarios.service';
import type { RegistrarClienteDto } from './dto/registrar-cliente.dto';
import { RegistroClienteService } from './registro-cliente.service';
import type { SesionesService } from './sesiones.service';

const datos: RegistrarClienteDto = {
  nombre: 'Ana',
  apellido: 'Paz',
  telefono: '3751123456',
  email: ' Ana@Correo.com ',
  contrasena: 'Clave2026',
  confirmacionContrasena: 'Clave2026',
  aceptaTerminos: true,
};

const rolCliente = { id: 'r3', nombre: 'Cliente', descripcion: '' } as Rol;

function persona(cambios: Partial<Persona> = {}): Persona {
  return {
    id: 'p1',
    nombre: 'Ana',
    apellido: 'Paz',
    telefono: null,
    email: 'ana@correo.com',
    ...cambios,
  };
}

const clienteActivo = { id: 'p1', estado: 'Activo' } as Cliente;
const clienteInactivo = { id: 'p1', estado: 'Inactivo' } as Cliente;
const cuenta = { id: 'u1', persona: persona(), rol: rolCliente } as Usuario;

describe('RegistroClienteService', () => {
  const jwt = new JwtService({
    secret: 'x'.repeat(32),
    signOptions: { expiresIn: '1h' },
  });
  let personas: jest.Mocked<
    Pick<
      PersonasService,
      'buscarPorEmail' | 'buscarPorTelefono' | 'crear' | 'actualizarTelefono'
    >
  >;
  let usuarios: jest.Mocked<
    Pick<
      UsuariosService,
      | 'buscarPorPersonaId'
      | 'buscarPorId'
      | 'buscarRol'
      | 'crearCuenta'
      | 'estaPendienteDeVerificacion'
      | 'guardarTokenDeUnSoloUso'
      | 'activarConToken'
    >
  >;
  let clientes: jest.Mocked<
    Pick<ClientesService, 'buscarPorPersonaId' | 'crearDesdeTiendaOnline'>
  >;
  let sesiones: jest.Mocked<Pick<SesionesService, 'abrirSesion'>>;
  let correo: jest.Mocked<Pick<CorreoService, 'enviar'>>;
  let servicio: RegistroClienteService;

  beforeEach(() => {
    personas = {
      buscarPorEmail: jest.fn().mockResolvedValue(null),
      buscarPorTelefono: jest.fn().mockResolvedValue(null),
      crear: jest.fn().mockResolvedValue(persona()),
      actualizarTelefono: jest.fn().mockResolvedValue(undefined),
    };
    usuarios = {
      buscarPorPersonaId: jest.fn().mockResolvedValue(null),
      buscarPorId: jest.fn().mockResolvedValue(cuenta),
      buscarRol: jest.fn().mockResolvedValue(rolCliente),
      crearCuenta: jest.fn().mockResolvedValue(cuenta),
      estaPendienteDeVerificacion: jest.fn().mockResolvedValue(false),
      guardarTokenDeUnSoloUso: jest.fn().mockResolvedValue(undefined),
      activarConToken: jest.fn().mockResolvedValue(true),
    };
    clientes = {
      buscarPorPersonaId: jest.fn().mockResolvedValue(clienteActivo),
      crearDesdeTiendaOnline: jest.fn().mockResolvedValue(clienteActivo),
    };
    sesiones = {
      abrirSesion: jest.fn().mockResolvedValue({ token: 'jwt-de-sesion' }),
    };
    correo = { enviar: jest.fn().mockResolvedValue(undefined) };
    const dataSource = {
      transaction: jest.fn((accion: (m: EntityManager) => unknown) =>
        accion({} as EntityManager),
      ),
    } as unknown as DataSource;
    const config = {
      get: () => ({ urlFrontend: 'http://localhost:3001' }),
    } as unknown as ConfigService;

    servicio = new RegistroClienteService(
      config as never,
      dataSource,
      personas as unknown as PersonasService,
      usuarios as unknown as UsuariosService,
      clientes as unknown as ClientesService,
      sesiones as unknown as SesionesService,
      jwt,
      correo as unknown as CorreoService,
    );
  });

  describe('cliente nuevo', () => {
    it('crea persona, cliente y cuenta activa, e inicia la sesión sin pedir confirmar el correo', async () => {
      const respuesta = await servicio.registrar(datos);

      expect(personas.crear).toHaveBeenCalledWith(
        expect.objectContaining({
          telefono: '3751123456',
          email: 'ana@correo.com',
        }),
        expect.anything(),
      );
      expect(clientes.crearDesdeTiendaOnline).toHaveBeenCalledWith(
        'p1',
        expect.anything(),
      );
      const nueva = usuarios.crearCuenta.mock.calls[0][0];
      expect(nueva.activo).toBe(true);
      expect(nueva.contrasenaHash).not.toContain('Clave2026');
      expect(respuesta).toMatchObject({
        verificacionPendiente: false,
        sesion: { token: 'jwt-de-sesion' },
      });
      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('rechaza un teléfono que ya pertenece a otro cliente', async () => {
      personas.buscarPorTelefono.mockResolvedValue(persona({ id: 'otra' }));
      await expect(servicio.registrar(datos)).rejects.toMatchObject({
        campo: 'telefono',
        mensaje: expect.stringContaining('comunicate con la pastelería'),
      });
      expect(usuarios.crearCuenta).not.toHaveBeenCalled();
    });
  });

  describe('correo que ya existe', () => {
    it('rechaza si el correo ya tiene una cuenta con acceso web', async () => {
      personas.buscarPorEmail.mockResolvedValue(persona());
      usuarios.buscarPorPersonaId.mockResolvedValue(cuenta);
      await expect(servicio.registrar(datos)).rejects.toMatchObject({
        campo: 'email',
        mensaje:
          'El correo electrónico ingresado ya pertenece a una cuenta existente.',
      });
    });

    it('rechaza si el correo es de una persona que no es cliente (por ejemplo, un empleado)', async () => {
      personas.buscarPorEmail.mockResolvedValue(persona());
      clientes.buscarPorPersonaId.mockResolvedValue(null);
      await expect(servicio.registrar(datos)).rejects.toMatchObject({
        campo: 'email',
      });
    });

    it('rechaza si el cliente está dado de baja', async () => {
      personas.buscarPorEmail.mockResolvedValue(persona());
      clientes.buscarPorPersonaId.mockResolvedValue(clienteInactivo);
      await expect(servicio.registrar(datos)).rejects.toMatchObject({
        campo: 'email',
      });
    });
  });

  describe('vinculación con un perfil cargado en el local', () => {
    beforeEach(() => {
      personas.buscarPorEmail.mockResolvedValue(persona());
    });

    it('crea una cuenta inactiva, envía el enlace y no inicia sesión', async () => {
      const respuesta = await servicio.registrar(datos);

      expect(respuesta.verificacionPendiente).toBe(true);
      expect(respuesta.sesion).toBeUndefined();
      expect(usuarios.crearCuenta.mock.calls[0][0].activo).toBe(false);
      expect(sesiones.abrirSesion).not.toHaveBeenCalled();
      expect(clientes.crearDesdeTiendaOnline).not.toHaveBeenCalled();

      const mensaje = correo.enviar.mock.calls[0][0];
      expect(mensaje.para).toBe('ana@correo.com');
      expect(mensaje.texto).toContain(
        'http://localhost:3001/verificar-correo?token=',
      );
    });

    it('guarda solo el hash del token, con su vencimiento a 30 minutos', async () => {
      await servicio.registrar(datos);

      const texto = correo.enviar.mock.calls[0][0].texto;
      const token = decodeURIComponent(texto.match(/token=([^\s]+)/)![1]);
      const [, verificacion] = usuarios.guardarTokenDeUnSoloUso.mock.calls[0];
      expect(verificacion.tokenHash).toBe(hashearToken(token));
      expect(verificacion.tokenHash).not.toBe(token);
      const minutos = (verificacion.expira.getTime() - Date.now()) / 60_000;
      expect(minutos).toBeGreaterThan(29);
      expect(minutos).toBeLessThanOrEqual(30);
    });

    it('completa el teléfono si el perfil no lo tenía', async () => {
      await servicio.registrar(datos);
      expect(personas.actualizarTelefono).toHaveBeenCalledWith(
        'p1',
        '3751123456',
        expect.anything(),
      );
    });

    it('no pisa el teléfono que el perfil ya tenía', async () => {
      personas.buscarPorEmail.mockResolvedValue(
        persona({ telefono: '3751999999' }),
      );
      await servicio.registrar(datos);
      expect(personas.actualizarTelefono).not.toHaveBeenCalled();
    });

    it('rechaza si el teléfono ingresado pertenece a otro perfil', async () => {
      personas.buscarPorTelefono.mockResolvedValue(persona({ id: 'otra' }));
      await expect(servicio.registrar(datos)).rejects.toMatchObject({
        campo: 'telefono',
      });
      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('si ya había un registro pendiente lo reinicia con la contraseña nueva y reenvía el enlace', async () => {
      usuarios.buscarPorPersonaId.mockResolvedValue(cuenta);
      usuarios.estaPendienteDeVerificacion.mockResolvedValue(true);

      const respuesta = await servicio.registrar(datos);

      expect(respuesta.verificacionPendiente).toBe(true);
      expect(usuarios.crearCuenta).not.toHaveBeenCalled();
      const [id, , contrasenaHash] =
        usuarios.guardarTokenDeUnSoloUso.mock.calls[0];
      expect(id).toBe('u1');
      expect(contrasenaHash).toBeDefined();
      expect(correo.enviar).toHaveBeenCalledTimes(1);
    });
  });

  describe('verificar el correo', () => {
    const firmar = (payload: object, expiresIn: number | string = '30m') =>
      jwt.sign(payload, { expiresIn: expiresIn as number });

    it('con un enlace válido activa la cuenta e inicia la sesión', async () => {
      const token = firmar({ sub: 'u1', proposito: 'verificar-correo' });
      const respuesta = await servicio.verificarCorreo(token);

      expect(usuarios.activarConToken).toHaveBeenCalledWith(
        'u1',
        hashearToken(token),
      );
      expect(respuesta).toMatchObject({ token: 'jwt-de-sesion' });
    });

    it.each([
      ['no es un token', 'cualquier-cosa'],
      [
        'es un token de sesión (otro propósito)',
        jwt.sign({ sub: 'u1', rol: 'Cliente', sid: 's1' }),
      ],
      [
        'venció',
        jwt.sign(
          { sub: 'u1', proposito: 'verificar-correo' },
          { expiresIn: -10 },
        ),
      ],
    ])('rechaza un enlace que %s', async (_motivo, token) => {
      await expect(servicio.verificarCorreo(token)).rejects.toMatchObject({
        mensaje: 'El enlace venció o ya fue utilizado. Podés pedir uno nuevo.',
      });
      expect(usuarios.activarConToken).not.toHaveBeenCalled();
    });

    it('rechaza un enlace ya usado', async () => {
      usuarios.activarConToken.mockResolvedValue(false);
      const token = firmar({ sub: 'u1', proposito: 'verificar-correo' });
      await expect(servicio.verificarCorreo(token)).rejects.toMatchObject({
        mensaje: 'El enlace venció o ya fue utilizado. Podés pedir uno nuevo.',
      });
      expect(sesiones.abrirSesion).not.toHaveBeenCalled();
    });

    it('no activa la cuenta de un cliente dado de baja', async () => {
      clientes.buscarPorPersonaId.mockResolvedValue(clienteInactivo);
      const token = firmar({ sub: 'u1', proposito: 'verificar-correo' });
      await expect(servicio.verificarCorreo(token)).rejects.toBeDefined();
      expect(usuarios.activarConToken).not.toHaveBeenCalled();
    });
  });

  describe('reenviar la verificación', () => {
    const MENSAJE =
      'Si hay un registro pendiente con ese correo, te enviamos un enlace nuevo.';

    it('si hay un registro pendiente manda un enlace nuevo sin cambiar la contraseña', async () => {
      personas.buscarPorEmail.mockResolvedValue(persona());
      usuarios.buscarPorPersonaId.mockResolvedValue(cuenta);
      usuarios.estaPendienteDeVerificacion.mockResolvedValue(true);

      await expect(
        servicio.reenviarVerificacion('Ana@correo.com'),
      ).resolves.toEqual({ mensaje: MENSAJE });

      expect(correo.enviar).toHaveBeenCalledTimes(1);
      expect(usuarios.guardarTokenDeUnSoloUso.mock.calls[0]).toHaveLength(2);
    });

    it('responde lo mismo, sin enviar nada, si el correo no tiene un registro pendiente', async () => {
      await expect(
        servicio.reenviarVerificacion('nadie@correo.com'),
      ).resolves.toEqual({ mensaje: MENSAJE });
      expect(correo.enviar).not.toHaveBeenCalled();
    });
  });

  it('no activa una cuenta que ya no existe', async () => {
    usuarios.buscarPorId.mockResolvedValue(null);
    const token = jwt.sign({ sub: 'u1', proposito: 'verificar-correo' });

    await expect(servicio.verificarCorreo(token)).rejects.toBeDefined();
    expect(usuarios.activarConToken).not.toHaveBeenCalled();
  });

  it('si el reenvío falla, lo anota y responde igual', async () => {
    const errores = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    personas.buscarPorEmail.mockResolvedValue(persona());
    usuarios.buscarPorPersonaId.mockResolvedValue(cuenta);
    usuarios.estaPendienteDeVerificacion.mockResolvedValue(true);
    correo.enviar.mockRejectedValue(new Error('caída'));

    await expect(
      servicio.reenviarVerificacion('ana@correo.com'),
    ).resolves.toHaveProperty('mensaje');
    expect(errores).toHaveBeenCalled();
    errores.mockRestore();
  });
});
