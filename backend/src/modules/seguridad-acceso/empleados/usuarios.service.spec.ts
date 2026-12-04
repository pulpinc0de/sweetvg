import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { EntityManager, Repository } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import { BuscarEmpleadosDto } from './dto/buscar-empleados.dto';
import { CrearEmpleadoDto } from './dto/crear-empleado.dto';
import { DesactivarEmpleadoDto } from './dto/desactivar-empleado.dto';
import { ModificarEmpleadoDto } from './dto/modificar-empleado.dto';
import { EmpleadosController } from './empleados.controller';
import type { EmpleadosService } from './empleados.service';
import type { Persona } from './entities/persona.entity';
import { PersonasService } from './personas.service';
import { UsuariosService } from './usuarios.service';

const repositorio = () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findOneBy: jest.fn(),
  findOneByOrFail: jest.fn(),
  existsBy: jest.fn(),
  update: jest.fn(),
  insert: jest.fn(),
  create: jest.fn((d: object) => d),
  save: jest.fn((d: object) => Promise.resolve(d)),
  createQueryBuilder: jest.fn(),
});

describe('UsuariosService', () => {
  let usuarios: ReturnType<typeof repositorio>;
  let sesiones: ReturnType<typeof repositorio>;
  let empleados: ReturnType<typeof repositorio>;
  let roles: ReturnType<typeof repositorio>;
  let enTransaccion: ReturnType<typeof repositorio>;
  let manager: EntityManager;
  let consulta: ReturnType<typeof consultaSimulada>;
  let servicio: UsuariosService;

  const resultados = (valores: Record<string, unknown>) => {
    consulta = consultaSimulada(valores);
    usuarios.createQueryBuilder.mockReturnValue(consulta.builder);
    enTransaccion.createQueryBuilder.mockReturnValue(consulta.builder);
  };

  beforeEach(() => {
    usuarios = repositorio();
    sesiones = repositorio();
    empleados = repositorio();
    roles = repositorio();
    enTransaccion = repositorio();
    manager = {
      getRepository: () => enTransaccion,
    } as unknown as EntityManager;
    servicio = new UsuariosService(
      usuarios as unknown as Repository<never>,
      sesiones as unknown as Repository<never>,
      empleados as unknown as Repository<never>,
      roles as unknown as Repository<never>,
    );
  });

  it('da los nombres de los usuarios pedidos', async () => {
    await expect(servicio.nombresDeUsuarios([])).resolves.toEqual(new Map());
    expect(usuarios.find).not.toHaveBeenCalled();

    usuarios.find.mockResolvedValue([
      { id: 'u1', persona: { nombre: 'Ana', apellido: 'Paz' } },
    ]);
    await expect(servicio.nombresDeUsuarios(['u1'])).resolves.toEqual(
      new Map([['u1', 'Ana Paz']]),
    );
  });

  it('lista a los administradores que tienen correo', async () => {
    usuarios.find.mockResolvedValue([
      { persona: { nombre: 'Vanesa', email: 'v@x.test' } },
      { persona: { nombre: 'Sin correo', email: null } },
    ]);

    await expect(servicio.listarAdministradoresActivos()).resolves.toEqual([
      { nombre: 'Vanesa', email: 'v@x.test' },
    ]);
  });

  it('crea la cuenta con o sin enlace de verificación', async () => {
    const base = {
      persona: {} as Persona,
      rol: {} as never,
      contrasenaHash: null,
      activo: true,
    };

    await expect(servicio.crearCuenta(base)).resolves.toMatchObject({
      origenAuth: 'Credenciales',
      tokenRecuperacion: null,
    });
    await expect(
      servicio.crearCuenta(
        {
          ...base,
          origenAuth: 'Google' as never,
          verificacion: { tokenHash: 'h', expira: new Date() },
        },
        manager,
      ),
    ).resolves.toMatchObject({ origenAuth: 'Google', tokenRecuperacion: 'h' });
    expect(enTransaccion.save).toHaveBeenCalledTimes(1);
  });

  it('guarda un enlace de un solo uso, con clave nueva si la hay', async () => {
    const verificacion = { tokenHash: 'h', expira: new Date() };

    await servicio.guardarTokenDeUnSoloUso('u1', verificacion);
    await servicio.guardarTokenDeUnSoloUso('u1', verificacion, 'c', manager);

    expect(usuarios.update.mock.calls[0][1]).not.toHaveProperty('contrasena');
    expect(enTransaccion.update.mock.calls[0][1]).toHaveProperty(
      'contrasena',
      'c',
    );
  });

  it.each([
    [{ affected: 1 }, true],
    [{ affected: 0 }, false],
    [{}, false],
  ])('usa el enlace solo si sigue vigente %j', async (respuesta, ok) => {
    resultados({ execute: respuesta });

    await expect(servicio.activarConToken('u1', 'h')).resolves.toBe(ok);
    await expect(
      servicio.cambiarContrasenaConToken('u1', 'h', 'c'),
    ).resolves.toBe(ok);
  });

  it('suspende la cuenta activa de una persona y le cierra las sesiones', async () => {
    enTransaccion.findOne.mockResolvedValueOnce(null);
    await servicio.suspenderCuentaDePersona('p1', manager);
    expect(enTransaccion.update).not.toHaveBeenCalled();

    enTransaccion.findOne.mockResolvedValueOnce({ id: 'u1' });
    await servicio.suspenderCuentaDePersona('p1', manager);
    expect(enTransaccion.update).toHaveBeenCalledTimes(2);
  });

  it('cierra las sesiones, dejando la actual si se indica', async () => {
    await servicio.cerrarSesionesDeUsuario('u1', 's1');
    await servicio.cerrarSesionesDeUsuario('u1');
    await servicio.cerrarSesion('s1');

    expect(sesiones.update.mock.calls[0][0]).toHaveProperty('id');
    expect(sesiones.update.mock.calls[1][0]).not.toHaveProperty('id');
    expect(sesiones.update).toHaveBeenCalledTimes(3);
  });

  it('suma un intento fallido y devuelve cuántos van', async () => {
    resultados({ execute: { raw: [{ intentosFallidos: 3 }] } });

    await expect(servicio.sumarIntentoFallido('u1')).resolves.toBe(3);
    const set = consulta.llamadas.find(([metodo]) => metodo === 'set')!;
    const columnas = set[1][0] as { intentosFallidos: () => string };
    expect(columnas.intentosFallidos()).toContain('+ 1');
  });

  it('consulta y actualiza cuentas y sesiones', async () => {
    resultados({ getOne: null, execute: {} });
    roles.findOneByOrFail.mockResolvedValue({ nombre: 'Cliente' });

    await servicio.buscarRol('Cliente' as never);
    await servicio.buscarPorPersonaId('p1');
    await servicio.estaPendienteDeVerificacion('u1');
    await servicio.enlaceDeRecuperacionVigente('u1', 'h');
    await servicio.actualizarContrasena('u1', 'c');
    await servicio.completarPrimerLogin('p1');
    await servicio.reactivarCuentaDePersona('p1', manager);
    await servicio.buscarPorIdConCredenciales('u1');
    await servicio.buscarPorEmailConCredenciales('a@x.test');
    await servicio.buscarPorId('u1');
    await servicio.actualizarAcceso('u1', { intentosFallidos: 0 });
    await servicio.debeCambiarContrasena('p1');
    await servicio.crearSesion({
      id: 's1',
      usuarioId: 'u1',
      tokenHash: 'h',
      fechaInicio: new Date(),
    });
    await servicio.buscarSesion('s1');

    expect(consulta.textos()).toContain('usuario.contrasena');
    expect(sesiones.insert).toHaveBeenCalled();
    expect(empleados.update).toHaveBeenCalledWith('p1', {
      primerLogin: false,
    });
  });
});

describe('PersonasService', () => {
  it('busca, crea y actualiza, dentro o fuera de una transacción', async () => {
    const propio = repositorio();
    const enTransaccion = repositorio();
    const manager = {
      getRepository: () => enTransaccion,
    } as unknown as EntityManager;
    const servicio = new PersonasService(
      propio as unknown as Repository<Persona>,
    );
    const datos = {
      nombre: 'Ana',
      apellido: 'Paz',
      telefono: null,
      email: null,
    };

    await servicio.buscarPorEmail('a@x.test');
    await servicio.buscarPorTelefono('1');
    for (const donde of [undefined, manager]) {
      await servicio.crear(datos, donde);
      await servicio.actualizar('p1', datos, donde);
      await servicio.actualizarTelefono('p1', '1', donde);
    }

    expect(propio.update).toHaveBeenCalledTimes(2);
    expect(enTransaccion.update).toHaveBeenCalledTimes(2);
  });
});

describe('Controlador y datos de empleados', () => {
  it('delega cada acción', async () => {
    const dobles = {
      registrar: jest.fn(),
      buscar: jest.fn(),
      obtener: jest.fn(),
      modificar: jest.fn(),
      desactivar: jest.fn(),
      reactivar: jest.fn(),
    };
    const controlador = new EmpleadosController(
      dobles as unknown as EmpleadosService,
    );
    const nada = {} as never;

    await controlador.registrar(nada);
    await controlador.buscar(nada);
    await controlador.obtener('e');
    await controlador.modificar('e', nada);
    await controlador.desactivar('e', nada);
    await controlador.reactivar('e');

    for (const doble of Object.values(dobles)) {
      expect(doble).toHaveBeenCalled();
    }
  });

  it.each([
    [BuscarEmpleadosDto, { pagina: '0', limite: '5' }, 'pagina'],
    [CrearEmpleadoDto, { rol: 'Cliente' }, 'rol'],
    [DesactivarEmpleadoDto, {}, 'confirmar'],
    [ModificarEmpleadoDto, { email: 'x', nombre: ' A ' }, 'email'],
  ])('valida %p', async (clase, datos, campo) => {
    const errores = await validate(
      plainToInstance(clase as new () => object, datos),
    );

    expect(errores.map((e) => e.property)).toContain(campo);
  });
});
