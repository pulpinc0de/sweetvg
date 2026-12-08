import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { hashearToken } from '../../../common/utils/hash-token';
import type { AuditoriaService } from '../../reportes-automatizaciones/auditoria/auditoria.service';
import type { UsuariosService } from '../empleados/usuarios.service';
import { cuentaBloqueada } from './acceso';
import { AutenticacionController } from './autenticacion.controller';
import { AutenticacionService } from './autenticacion.service';
import type { ContrasenaService } from './contrasena.service';
import { CambiarContrasenaDto } from './dto/cambiar-contrasena.dto';
import { IniciarSesionGoogleDto } from './dto/iniciar-sesion-google.dto';
import { IniciarSesionDto } from './dto/iniciar-sesion.dto';
import {
  RestablecerContrasenaDto,
  SolicitarRecuperacionDto,
  ValidarEnlaceDto,
} from './dto/recuperar-contrasena.dto';
import { ReenviarVerificacionDto } from './dto/reenviar-verificacion.dto';
import { RegistrarClienteDto } from './dto/registrar-cliente.dto';
import { VerificarCorreoDto } from './dto/verificar-correo.dto';
import type { GoogleAuthService } from './google-auth.service';
import type { RegistroClienteService } from './registro-cliente.service';
import { SesionesService } from './sesiones.service';
import { ValidadorSesionServidor } from './validador-sesion.servidor';

const usuario = {
  id: 'u1',
  activo: true,
  rol: { nombre: 'Empleado' },
  persona: {
    id: 'p1',
    nombre: 'Ana',
    apellido: 'Paz',
    email: 'ana@x.test',
    telefono: null,
  },
} as never;

describe('SesionesService', () => {
  const jwt = new JwtService({
    secret: 'x'.repeat(32),
    signOptions: { expiresIn: '1h' },
  });
  const usuarios = {
    crearSesion: jest.fn(),
    actualizarAcceso: jest.fn(),
    debeCambiarContrasena: jest.fn().mockResolvedValue(true),
  };
  const auditoria = { registrarEvento: jest.fn() };
  const servicio = new SesionesService(
    usuarios as unknown as UsuariosService,
    jwt,
    auditoria as unknown as AuditoriaService,
  );

  afterEach(() => jest.restoreAllMocks());

  it('abre la sesión guardando solo el hash del token', async () => {
    auditoria.registrarEvento.mockResolvedValue(undefined);

    const sesion = await servicio.abrirSesion(usuario);

    expect(usuarios.crearSesion.mock.calls[0][0].tokenHash).toBe(
      hashearToken(sesion.token),
    );
    expect(sesion.usuario).toMatchObject({
      personaId: 'p1',
      cambioObligatorio: true,
    });
    expect(jwt.decode(sesion.token)).not.toHaveProperty('google');
  });

  it.each([new Error('caída'), 'texto'])(
    'por Google no pide cambiar la clave, aunque falle la auditoría (%s)',
    async (falla) => {
      const errores = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      auditoria.registrarEvento.mockRejectedValue(falla);

      const sesion = await servicio.abrirSesion(usuario, new Date(), true);

      expect(sesion.usuario.cambioObligatorio).toBe(false);
      expect(jwt.decode(sesion.token)).toHaveProperty('google', true);
      expect(errores).toHaveBeenCalled();
    },
  );
});

describe('AutenticacionService: cierre y perfil', () => {
  const usuarios = { cerrarSesion: jest.fn(), buscarPorId: jest.fn() };
  const sesiones = { armarPerfil: jest.fn() };
  const auditoria = { registrarEvento: jest.fn() };
  const servicio = new AutenticacionService(
    usuarios as unknown as UsuariosService,
    sesiones as unknown as SesionesService,
    auditoria as unknown as AuditoriaService,
  );

  afterEach(() => jest.restoreAllMocks());

  it.each([new Error('caída'), 'texto'])(
    'cierra la sesión aunque falle la auditoría (%s)',
    async (falla) => {
      const errores = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      auditoria.registrarEvento.mockRejectedValue(falla);

      await servicio.cerrarSesion('s1', 'u1');

      expect(usuarios.cerrarSesion).toHaveBeenCalledWith('s1');
      expect(errores).toHaveBeenCalled();
    },
  );

  it('da el perfil de quien está conectado', async () => {
    usuarios.buscarPorId.mockResolvedValueOnce(usuario);
    await servicio.obtenerPerfil('u1', true);
    expect(sesiones.armarPerfil).toHaveBeenCalledWith(usuario, true);

    usuarios.buscarPorId.mockResolvedValueOnce(null);
    await expect(servicio.obtenerPerfil('x', false)).rejects.toBeDefined();
  });
});

describe('ValidadorSesionServidor', () => {
  const usuarios = {
    buscarSesion: jest.fn(),
    debeCambiarContrasena: jest.fn().mockResolvedValue(true),
  };
  const validador = new ValidadorSesionServidor(
    usuarios as unknown as UsuariosService,
  );
  const payload = { sub: 'u1', rol: 'Empleado', sid: 's1' } as const;
  const sesion = (cambios: object = {}) => ({
    id: 's1',
    estado: 'Activa',
    token: hashearToken('token'),
    usuario,
    ...cambios,
  });

  it('acepta una sesión activa del mismo usuario y token', async () => {
    usuarios.buscarSesion.mockResolvedValue(sesion());

    await expect(validador.validar(payload, 'token')).resolves.toEqual({
      id: 'u1',
      rol: 'Empleado',
      sesionId: 's1',
      cambioObligatorio: true,
    });
    await expect(
      validador.validar({ ...payload, google: true }, 'token'),
    ).resolves.toMatchObject({ cambioObligatorio: false });
  });

  it.each([
    null,
    sesion({ estado: 'Cerrada' }),
    sesion({ usuario: { id: 'otro' } }),
    sesion({ token: 'otro' }),
    sesion({ usuario: { id: 'u1', activo: false } }),
  ])('rechaza el resto (%#)', async (encontrada) => {
    usuarios.buscarSesion.mockResolvedValue(encontrada);

    await expect(validador.validar(payload, 'token')).resolves.toBeNull();
  });
});

describe('Acceso, controlador y datos', () => {
  it('avisa cuánto falta para desbloquear', () => {
    const ahora = new Date();
    const en = (ms: number) =>
      cuentaBloqueada(new Date(ahora.getTime() + ms), ahora).mensaje;

    expect(en(1000)).toContain('1 minuto.');
    expect(en(10 * 60_000)).toContain('10 minutos.');
  });

  it('cada ruta delega en su servicio', async () => {
    const dobles = {
      iniciarSesion: jest.fn(),
      cerrarSesion: jest.fn(),
      obtenerPerfil: jest.fn(),
      registrar: jest.fn(),
      verificarCorreo: jest.fn(),
      reenviarVerificacion: jest.fn(),
      solicitarRecuperacion: jest.fn(),
      validarEnlace: jest.fn(),
      restablecer: jest.fn(),
      cambiar: jest.fn(),
    };
    const google = { iniciarSesion: jest.fn() };
    const controlador = new AutenticacionController(
      dobles as unknown as AutenticacionService,
      dobles as unknown as RegistroClienteService,
      google as unknown as GoogleAuthService,
      dobles as unknown as ContrasenaService,
    );
    const nada = {} as never;
    const actual = { id: 'u1', sesionId: 's1', cambioObligatorio: false };

    await controlador.iniciarSesionEnPanel(nada);
    await controlador.iniciarSesionEnTienda(nada);
    await controlador.iniciarSesionEnPanelConGoogle(nada);
    await controlador.iniciarSesionEnTiendaConGoogle(nada);
    await controlador.registrarCliente(nada);
    await controlador.verificarCorreo(nada);
    await controlador.reenviarVerificacion(nada);
    await controlador.solicitarRecuperacion(nada);
    await controlador.validarEnlaceDeRecuperacion(nada);
    await controlador.restablecerContrasena(nada);
    await controlador.cambiarContrasena(actual as never, nada);
    await controlador.cerrarSesion(actual as never);
    await controlador.obtenerPerfil(actual as never);

    expect(dobles.iniciarSesion.mock.calls.map((c) => c[1])).toEqual([
      'panel',
      'tienda',
    ]);
    expect(google.iniciarSesion).toHaveBeenCalledTimes(2);
    expect(dobles.cerrarSesion).toHaveBeenCalledWith('s1', 'u1');
    for (const doble of Object.values(dobles)) {
      expect(doble).toHaveBeenCalled();
    }
  });

  it.each([
    [CambiarContrasenaDto, 'nuevaContrasena'],
    [IniciarSesionDto, 'email'],
    [IniciarSesionGoogleDto, 'credencial'],
    [SolicitarRecuperacionDto, 'email'],
    [ValidarEnlaceDto, 'token'],
    [RestablecerContrasenaDto, 'confirmacionContrasena'],
    [ReenviarVerificacionDto, 'email'],
    [RegistrarClienteDto, 'aceptaTerminos'],
    [VerificarCorreoDto, 'token'],
  ])('%p exige sus datos', async (clase, campo) => {
    const errores = await validate(
      plainToInstance(clase as new () => object, {}),
    );

    expect(errores.map((e) => e.property)).toContain(campo);
  });
});
