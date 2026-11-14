import { JwtService } from '@nestjs/jwt';
import { hashSync } from 'bcrypt';
import { hashearToken } from '../../../common/utils/hash-token';
import type { Usuario } from '../empleados/entities/usuario.entity';
import type { UsuariosService } from '../empleados/usuarios.service';
import { AutenticacionService } from './autenticacion.service';
import { AuditoriaService } from '../../reportes-automatizaciones/auditoria/auditoria.service';
import { SesionesService } from './sesiones.service';

const CONTRASENA = 'Clave2026';

function crearUsuario(cambios: Partial<Usuario> = {}): Usuario {
  return {
    id: 'u1',
    persona: {
      id: 'p1',
      nombre: 'Ana',
      apellido: 'Paz',
      telefono: null,
      email: 'ana@correo.com',
    },
    rol: { id: 'r1', nombre: 'Empleado', descripcion: '' },
    contrasena: hashSync(CONTRASENA, 4),
    activo: true,
    ultimoAcceso: null,
    intentosFallidos: 0,
    bloqueadoHasta: null,
    origenAuth: 'Credenciales',
    tokenRecuperacion: null,
    fechaExpiracionToken: null,
    ...cambios,
  };
}

describe('AutenticacionService', () => {
  const jwt = new JwtService({
    secret: 'x'.repeat(32),
    signOptions: { expiresIn: '1h' },
  });
  let usuarios: jest.Mocked<
    Pick<
      UsuariosService,
      | 'buscarPorEmailConCredenciales'
      | 'buscarPorId'
      | 'actualizarAcceso'
      | 'sumarIntentoFallido'
      | 'debeCambiarContrasena'
      | 'estaPendienteDeVerificacion'
      | 'crearSesion'
      | 'cerrarSesion'
    >
  >;
  let servicio: AutenticacionService;
  let auditoria: { registrarEvento: jest.Mock };

  beforeEach(() => {
    usuarios = {
      buscarPorEmailConCredenciales: jest.fn(),
      buscarPorId: jest.fn(),
      actualizarAcceso: jest.fn().mockResolvedValue(undefined),
      sumarIntentoFallido: jest.fn(),
      debeCambiarContrasena: jest.fn().mockResolvedValue(false),
      estaPendienteDeVerificacion: jest.fn().mockResolvedValue(false),
      crearSesion: jest.fn().mockResolvedValue(undefined),
      cerrarSesion: jest.fn().mockResolvedValue(undefined),
    };
    const repositorio = usuarios as unknown as UsuariosService;
    auditoria = { registrarEvento: jest.fn().mockResolvedValue(undefined) };
    const registro = auditoria as unknown as AuditoriaService;
    servicio = new AutenticacionService(
      repositorio,
      new SesionesService(repositorio, jwt, registro),
      registro,
    );
  });

  const datos = (contrasena = CONTRASENA) => ({
    email: ' Ana@Correo.com ',
    contrasena,
  });

  describe('credenciales', () => {
    it('con un correo que no existe responde el mensaje genérico y no cuenta intentos', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(null);
      await expect(
        servicio.iniciarSesion(datos(), 'panel'),
      ).rejects.toMatchObject({
        mensaje: 'Correo o contraseña incorrectos.',
      });
      expect(usuarios.sumarIntentoFallido).not.toHaveBeenCalled();
    });

    it('busca el correo sin espacios y en minúscula', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(crearUsuario());
      await servicio.iniciarSesion(datos(), 'panel');
      expect(usuarios.buscarPorEmailConCredenciales).toHaveBeenCalledWith(
        'ana@correo.com',
      );
    });

    it('con contraseña incorrecta suma un intento y responde el mensaje genérico', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(crearUsuario());
      usuarios.sumarIntentoFallido.mockResolvedValue(1);
      await expect(
        servicio.iniciarSesion(datos('Otra2026'), 'panel'),
      ).rejects.toMatchObject({
        mensaje: 'Correo o contraseña incorrectos.',
      });
      expect(usuarios.sumarIntentoFallido).toHaveBeenCalledWith('u1');
      expect(usuarios.crearSesion).not.toHaveBeenCalled();
    });

    it('una cuenta que solo ingresa con Google no entra con contraseña', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(
        crearUsuario({ contrasena: null }),
      );
      usuarios.sumarIntentoFallido.mockResolvedValue(1);
      await expect(
        servicio.iniciarSesion(datos(), 'panel'),
      ).rejects.toMatchObject({
        mensaje: 'Correo o contraseña incorrectos.',
      });
    });
  });

  describe('bloqueo', () => {
    it('al quinto intento fallido bloquea la cuenta 15 minutos e informa cuánto falta', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(crearUsuario());
      usuarios.sumarIntentoFallido.mockResolvedValue(5);
      const antes = Date.now();

      await expect(
        servicio.iniciarSesion(datos('Otra2026'), 'panel'),
      ).rejects.toMatchObject({
        codigo: 'DEMASIADOS_INTENTOS',
        mensaje: expect.stringContaining('15 minutos'),
      });

      const [id, cambios] = usuarios.actualizarAcceso.mock.calls[0];
      expect(id).toBe('u1');
      expect(cambios.intentosFallidos).toBe(0);
      const duracion = (cambios.bloqueadoHasta as Date).getTime() - antes;
      expect(duracion).toBeGreaterThanOrEqual(15 * 60_000);
      expect(duracion).toBeLessThan(15 * 60_000 + 5_000);
    });

    it('con la cuenta bloqueada rechaza aunque la contraseña sea correcta', async () => {
      const bloqueadoHasta = new Date(Date.now() + 7 * 60_000);
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(
        crearUsuario({ bloqueadoHasta }),
      );
      await expect(
        servicio.iniciarSesion(datos(), 'panel'),
      ).rejects.toMatchObject({
        codigo: 'DEMASIADOS_INTENTOS',
        mensaje: expect.stringContaining('7 minutos'),
      });
      expect(usuarios.crearSesion).not.toHaveBeenCalled();
    });

    it('si el bloqueo ya venció deja ingresar', async () => {
      const bloqueadoHasta = new Date(Date.now() - 1_000);
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(
        crearUsuario({ bloqueadoHasta }),
      );
      await expect(
        servicio.iniciarSesion(datos(), 'panel'),
      ).resolves.toBeDefined();
    });
  });

  describe('estado de la cuenta y pantalla de ingreso', () => {
    it('una cuenta inactiva con la contraseña correcta recibe el aviso de suspensión', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(
        crearUsuario({ activo: false }),
      );
      await expect(
        servicio.iniciarSesion(datos(), 'panel'),
      ).rejects.toMatchObject({
        codigo: 'SIN_PERMISO',
        mensaje: expect.stringContaining('suspendido'),
      });
    });

    it('una cuenta que espera la confirmación del correo recibe el aviso para confirmarlo', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(
        crearUsuario({ activo: false }),
      );
      usuarios.estaPendienteDeVerificacion.mockResolvedValue(true);
      await expect(
        servicio.iniciarSesion(datos(), 'tienda'),
      ).rejects.toMatchObject({
        codigo: 'SIN_PERMISO',
        mensaje: expect.stringContaining('confirmar tu correo'),
      });
    });

    it('una cuenta inactiva con contraseña incorrecta recibe el mensaje genérico', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(
        crearUsuario({ activo: false }),
      );
      usuarios.sumarIntentoFallido.mockResolvedValue(1);
      await expect(
        servicio.iniciarSesion(datos('Otra2026'), 'panel'),
      ).rejects.toMatchObject({
        mensaje: 'Correo o contraseña incorrectos.',
      });
    });

    it('un cliente no puede ingresar al panel interno', async () => {
      const cliente = crearUsuario({
        rol: { id: 'r3', nombre: 'Cliente', descripcion: '' },
      });
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(cliente);
      await expect(
        servicio.iniciarSesion(datos(), 'panel'),
      ).rejects.toMatchObject({
        mensaje: 'Correo o contraseña incorrectos.',
      });
      expect(usuarios.crearSesion).not.toHaveBeenCalled();
    });

    it('un empleado no puede ingresar a la tienda online', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(crearUsuario());
      await expect(
        servicio.iniciarSesion(datos(), 'tienda'),
      ).rejects.toMatchObject({
        mensaje: 'Correo o contraseña incorrectos.',
      });
    });

    it('un cliente ingresa a la tienda', async () => {
      const cliente = crearUsuario({
        rol: { id: 'r3', nombre: 'Cliente', descripcion: '' },
      });
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(cliente);
      const respuesta = await servicio.iniciarSesion(datos(), 'tienda');
      expect(respuesta.usuario.rol).toBe('Cliente');
    });
  });

  describe('ingreso correcto', () => {
    it('emite un token firmado, guarda solo su hash y reinicia los intentos', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(
        crearUsuario({ intentosFallidos: 3 }),
      );

      const respuesta = await servicio.iniciarSesion(datos(), 'panel');

      const payload = jwt.verify<{ sub: string; rol: string; sid: string }>(
        respuesta.token,
      );
      expect(payload).toMatchObject({ sub: 'u1', rol: 'Empleado' });

      const sesion = usuarios.crearSesion.mock.calls[0][0];
      expect(sesion.id).toBe(payload.sid);
      expect(sesion.usuarioId).toBe('u1');
      expect(sesion.tokenHash).toBe(hashearToken(respuesta.token));
      expect(sesion.tokenHash).not.toBe(respuesta.token);

      expect(usuarios.actualizarAcceso).toHaveBeenCalledWith(
        'u1',
        expect.objectContaining({ intentosFallidos: 0, bloqueadoHasta: null }),
      );
      expect(new Date(respuesta.expiraEn).getTime()).toBeGreaterThan(
        Date.now(),
      );
    });

    it('no devuelve la contraseña ni ningún dato interno', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(crearUsuario());
      const respuesta = await servicio.iniciarSesion(datos(), 'panel');
      expect(Object.keys(respuesta.usuario).sort()).toEqual(
        [
          'apellido',
          'cambioObligatorio',
          'email',
          'id',
          'nombre',
          'personaId',
          'rol',
          'telefono',
        ].sort(),
      );
    });

    it('avisa si el empleado debe cambiar su contraseña provisoria', async () => {
      usuarios.buscarPorEmailConCredenciales.mockResolvedValue(crearUsuario());
      usuarios.debeCambiarContrasena.mockResolvedValue(true);
      const respuesta = await servicio.iniciarSesion(datos(), 'panel');
      expect(respuesta.usuario.cambioObligatorio).toBe(true);
    });
  });

  it('cerrar sesión cierra la sesión indicada y lo registra en la auditoría', async () => {
    await servicio.cerrarSesion('s1', 'u1');
    expect(usuarios.cerrarSesion).toHaveBeenCalledWith('s1');
    expect(auditoria.registrarEvento).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: 'CierreSesion', usuarioId: 'u1' }),
    );
  });
});
