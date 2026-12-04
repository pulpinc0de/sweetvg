import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { hashSync } from 'bcrypt';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { hashearToken } from '../../../common/utils/hash-token';
import type { CorreoService } from '../../../integraciones/correo/correo.service';
import type { Rol } from '../empleados/entities/rol.entity';
import type { Usuario } from '../empleados/entities/usuario.entity';
import type { UsuariosService } from '../empleados/usuarios.service';
import { ContrasenaService } from './contrasena.service';

const MENSAJE_RECUPERACION =
  'Si el correo está registrado, recibirás un enlace en breve.';
const ENLACE_INVALIDO =
  'El enlace venció o ya fue utilizado. Podés pedir uno nuevo.';

const persona = {
  id: 'p1',
  nombre: 'Ana',
  apellido: 'Paz',
  telefono: null,
  email: 'ana@correo.com',
};
const rol = (nombre: Rol['nombre']) =>
  ({ id: 'r', nombre, descripcion: '' }) as Rol;
const cuenta = (cambios: Partial<Usuario> = {}) =>
  ({
    id: 'u1',
    persona,
    rol: rol('Empleado'),
    activo: true,
    contrasena: hashSync('Actual2026', 4),
    ...cambios,
  }) as Usuario;

describe('ContrasenaService', () => {
  const jwt = new JwtService({
    secret: 'x'.repeat(32),
    signOptions: { expiresIn: '1h' },
  });
  let usuarios: jest.Mocked<
    Pick<
      UsuariosService,
      | 'buscarPorEmailConCredenciales'
      | 'buscarPorId'
      | 'buscarPorIdConCredenciales'
      | 'guardarTokenDeUnSoloUso'
      | 'enlaceDeRecuperacionVigente'
      | 'cambiarContrasenaConToken'
      | 'actualizarContrasena'
      | 'completarPrimerLogin'
      | 'cerrarSesionesDeUsuario'
    >
  >;
  let correo: jest.Mocked<Pick<CorreoService, 'enviar'>>;
  let servicio: ContrasenaService;

  beforeEach(() => {
    usuarios = {
      buscarPorEmailConCredenciales: jest.fn().mockResolvedValue(null),
      buscarPorId: jest.fn().mockResolvedValue(cuenta()),
      buscarPorIdConCredenciales: jest.fn().mockResolvedValue(cuenta()),
      guardarTokenDeUnSoloUso: jest.fn().mockResolvedValue(undefined),
      enlaceDeRecuperacionVigente: jest.fn().mockResolvedValue(true),
      cambiarContrasenaConToken: jest.fn().mockResolvedValue(true),
      actualizarContrasena: jest.fn().mockResolvedValue(undefined),
      completarPrimerLogin: jest.fn().mockResolvedValue(undefined),
      cerrarSesionesDeUsuario: jest.fn().mockResolvedValue(undefined),
    };
    correo = { enviar: jest.fn().mockResolvedValue(undefined) };
    const config = {
      get: () => ({ urlFrontend: 'http://localhost:3001' }),
    } as unknown as ConfigService;
    servicio = new ContrasenaService(
      config as never,
      usuarios as unknown as UsuariosService,
      jwt,
      correo as unknown as CorreoService,
    );
  });

  const tokenValido = () =>
    jwt.sign({ sub: 'u1', proposito: 'recuperar-contrasena' });

  describe('pedir el enlace de recuperación', () => {
    it('con una cuenta activa guarda el hash del token (30 minutos) y envía el enlace', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(cuenta());

      await expect(
        servicio.solicitarRecuperacion(' Ana@Correo.com '),
      ).resolves.toEqual({ mensaje: MENSAJE_RECUPERACION });

      expect(usuarios.buscarPorEmailConCredenciales).toHaveBeenCalledWith(
        'ana@correo.com',
      );
      const mensaje = correo.enviar.mock.calls[0][0];
      expect(mensaje.para).toBe('ana@correo.com');
      const token = decodeURIComponent(
        mensaje.texto.match(/token=([^\s]+)/)![1],
      );
      expect(mensaje.texto).toContain(
        'http://localhost:3001/restablecer-contrasena?token=',
      );

      const [id, guardado] = usuarios.guardarTokenDeUnSoloUso.mock.calls[0];
      expect(id).toBe('u1');
      expect(guardado.tokenHash).toBe(hashearToken(token));
      expect(guardado.tokenHash).not.toBe(token);
      const minutos = (guardado.expira.getTime() - Date.now()) / 60_000;
      expect(minutos).toBeGreaterThan(29);
      expect(minutos).toBeLessThanOrEqual(30);
    });

    it('responde lo mismo y no envía nada si el correo no existe', async () => {
      await expect(
        servicio.solicitarRecuperacion('nadie@correo.com'),
      ).resolves.toEqual({ mensaje: MENSAJE_RECUPERACION });
      expect(correo.enviar).not.toHaveBeenCalled();
      expect(usuarios.guardarTokenDeUnSoloUso).not.toHaveBeenCalled();
    });

    it('responde lo mismo y no envía nada si la cuenta está inactiva', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(
        cuenta({ activo: false }),
      );
      await expect(
        servicio.solicitarRecuperacion('ana@correo.com'),
      ).resolves.toEqual({ mensaje: MENSAJE_RECUPERACION });
      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('si el correo no se puede enviar responde igual, para no revelar que la cuenta existe', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(cuenta());
      correo.enviar.mockRejectedValue(new Error('SendGrid caído'));
      await expect(
        servicio.solicitarRecuperacion('ana@correo.com'),
      ).resolves.toEqual({ mensaje: MENSAJE_RECUPERACION });
    });
  });

  describe('validar el enlace', () => {
    it('acepta un enlace vigente', async () => {
      // Un solo token: dos llamadas a `tokenValido()` pueden caer en segundos distintos.
      const token = tokenValido();
      await expect(servicio.validarEnlace(token)).resolves.toBeUndefined();
      expect(usuarios.enlaceDeRecuperacionVigente).toHaveBeenCalledWith(
        'u1',
        hashearToken(token),
      );
    });

    it('rechaza un enlace usado o reemplazado', async () => {
      usuarios.enlaceDeRecuperacionVigente.mockResolvedValue(false);
      await expect(servicio.validarEnlace(tokenValido())).rejects.toMatchObject(
        {
          mensaje: ENLACE_INVALIDO,
        },
      );
    });

    it.each([
      ['no es un token', 'cualquier-cosa'],
      [
        'es de verificación de correo (otro propósito)',
        jwt.sign({ sub: 'u1', proposito: 'verificar-correo' }),
      ],
      [
        'es un token de sesión',
        jwt.sign({ sub: 'u1', rol: 'Cliente', sid: 's' }),
      ],
      [
        'venció',
        jwt.sign(
          { sub: 'u1', proposito: 'recuperar-contrasena' },
          { expiresIn: -10 },
        ),
      ],
    ])('rechaza un enlace que %s', async (_motivo, token) => {
      await expect(servicio.validarEnlace(token)).rejects.toMatchObject({
        mensaje: ENLACE_INVALIDO,
      });
      expect(usuarios.enlaceDeRecuperacionVigente).not.toHaveBeenCalled();
    });
  });

  describe('restablecer la contraseña', () => {
    const datos = (token: string) => ({
      token,
      nuevaContrasena: 'Nueva2026',
      confirmacionContrasena: 'Nueva2026',
    });

    it('guarda la contraseña nueva cifrada, cierra las sesiones y deja de ser provisoria', async () => {
      const token = tokenValido();
      const respuesta = await servicio.restablecer(datos(token));

      const [id, tokenHash, contrasenaHash] =
        usuarios.cambiarContrasenaConToken.mock.calls[0];
      expect(id).toBe('u1');
      expect(tokenHash).toBe(hashearToken(token));
      expect(contrasenaHash).not.toContain('Nueva2026');
      expect(contrasenaHash).toMatch(/^\$2[aby]\$/);
      expect(usuarios.cerrarSesionesDeUsuario).toHaveBeenCalledWith('u1');
      expect(usuarios.completarPrimerLogin).toHaveBeenCalledWith('p1');
      expect(respuesta.origen).toBe('panel');
    });

    it('lleva a un cliente a la tienda', async () => {
      usuarios.buscarPorId.mockResolvedValue(cuenta({ rol: rol('Cliente') }));
      const respuesta = await servicio.restablecer(datos(tokenValido()));
      expect(respuesta.origen).toBe('tienda');
    });

    it('si el enlace ya se usó o venció no cambia nada', async () => {
      usuarios.cambiarContrasenaConToken.mockResolvedValue(false);
      await expect(
        servicio.restablecer(datos(tokenValido())),
      ).rejects.toMatchObject({ mensaje: ENLACE_INVALIDO });
      expect(usuarios.cerrarSesionesDeUsuario).not.toHaveBeenCalled();
    });

    it('un token con otro propósito no sirve', async () => {
      const token = jwt.sign({ sub: 'u1', proposito: 'verificar-correo' });
      await expect(servicio.restablecer(datos(token))).rejects.toMatchObject({
        mensaje: ENLACE_INVALIDO,
      });
      expect(usuarios.cambiarContrasenaConToken).not.toHaveBeenCalled();
    });
  });

  describe('cambiar la contraseña estando dentro', () => {
    const sesion: UsuarioAutenticado = {
      id: 'u1',
      rol: 'Empleado',
      sesionId: 's1',
      cambioObligatorio: false,
    };
    const datos = (cambios = {}) => ({
      contrasenaActual: 'Actual2026',
      nuevaContrasena: 'Nueva2026',
      confirmacionContrasena: 'Nueva2026',
      ...cambios,
    });

    it('guarda la nueva contraseña cifrada y cierra las demás sesiones, no la actual', async () => {
      await expect(servicio.cambiar(sesion, datos())).resolves.toEqual({
        mensaje: 'Tu contraseña se cambió correctamente.',
      });

      const [id, hash] = usuarios.actualizarContrasena.mock.calls[0];
      expect(id).toBe('u1');
      expect(hash).not.toContain('Nueva2026');
      expect(usuarios.completarPrimerLogin).toHaveBeenCalledWith('p1');
      expect(usuarios.cerrarSesionesDeUsuario).toHaveBeenCalledWith('u1', 's1');
    });

    it('rechaza si la contraseña actual es incorrecta, indicando el campo', async () => {
      await expect(
        servicio.cambiar(sesion, datos({ contrasenaActual: 'Otra2026' })),
      ).rejects.toMatchObject({
        campo: 'contrasenaActual',
        mensaje: 'La contraseña actual no es correcta.',
      });
      expect(usuarios.actualizarContrasena).not.toHaveBeenCalled();
    });

    it('rechaza si la nueva es igual a la actual', async () => {
      await expect(
        servicio.cambiar(sesion, datos({ nuevaContrasena: 'Actual2026' })),
      ).rejects.toMatchObject({
        campo: 'nuevaContrasena',
        mensaje: 'La nueva contraseña debe ser distinta de la actual.',
      });
      expect(usuarios.actualizarContrasena).not.toHaveBeenCalled();
    });

    it('una cuenta que solo ingresa con Google no tiene contraseña para cambiar', async () => {
      usuarios.buscarPorIdConCredenciales.mockResolvedValue(
        cuenta({ contrasena: null }),
      );
      await expect(servicio.cambiar(sesion, datos())).rejects.toMatchObject({
        mensaje: expect.stringContaining('ingresa con Google'),
      });
    });
  });

  it('si la cuenta desaparece en el medio, no sigue', async () => {
    usuarios.buscarPorId.mockResolvedValue(null);
    usuarios.buscarPorIdConCredenciales.mockResolvedValue(null);
    const nueva = {
      token: tokenValido(),
      nuevaContrasena: 'Nueva2026',
      confirmacionContrasena: 'Nueva2026',
    };

    await expect(servicio.restablecer(nueva)).rejects.toBeDefined();
    expect(usuarios.completarPrimerLogin).not.toHaveBeenCalled();
    await expect(
      servicio.cambiar({ id: 'u1' } as never, {
        ...nueva,
        contrasenaActual: 'Actual2026',
      }),
    ).rejects.toMatchObject({
      mensaje: expect.stringContaining('Tu sesión terminó'),
    });
  });
});
