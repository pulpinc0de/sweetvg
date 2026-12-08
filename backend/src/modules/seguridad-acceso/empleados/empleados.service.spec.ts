import type { DataSource, EntityManager } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import { REGLA_CONTRASENA } from '../../../common/utils/contrasena';
import type { CorreoService } from '../../../integraciones/correo/correo.service';
import { EmpleadosService } from './empleados.service';
import { Empleado } from './entities/empleado.entity';
import { Persona } from './entities/persona.entity';
import { NombreRol, Rol } from './entities/rol.entity';
import { Usuario } from './entities/usuario.entity';
import type { PersonasService } from './personas.service';
import type { UsuariosService } from './usuarios.service';

const MENSAJE_BAJA =
  'No es posible desactivar la única cuenta con rol Administrador. Asigne ese rol a otro usuario antes de continuar.';
const MENSAJE_ROL =
  'No es posible cambiar el rol de la única cuenta Administrador. Asigne ese rol a otro usuario antes de continuar.';

function crearCuenta(nombreRol: NombreRol, activo = true) {
  const persona = {
    id: 'p1',
    nombre: 'Ana',
    apellido: 'Paz',
    telefono: null,
    email: 'ana@correo.com',
  } as Persona;
  const usuario = {
    id: 'u1',
    persona,
    rol: { id: 'r', nombre: nombreRol, descripcion: '' } as Rol,
    activo,
    ultimoAcceso: null,
  } as Usuario;
  const empleado = {
    id: 'p1',
    persona,
    estado: activo ? 'Activo' : 'Inactivo',
    fechaAlta: '2026-01-01',
    fechaBaja: null,
    primerLogin: false,
  } as Empleado;
  return { persona, usuario, empleado };
}

/** Repositorio falso: cada método es un `jest.fn` que se configura en cada prueba. */
function repositorioFalso() {
  return {
    findOne: jest.fn(),
    findOneByOrFail: jest.fn(),
    countBy: jest.fn(),
    update: jest.fn().mockResolvedValue(undefined),
    save: jest.fn((entidad: unknown) => Promise.resolve(entidad)),
    create: jest.fn((datos: unknown) => datos),
  };
}

describe('EmpleadosService', () => {
  let repos: Map<unknown, ReturnType<typeof repositorioFalso>>;
  let manager: EntityManager;
  let dataSource: DataSource;
  let transaccion: jest.Mock;
  let personas: jest.Mocked<Pick<PersonasService, 'buscarPorEmail'>>;
  let usuariosService: jest.Mocked<
    Pick<UsuariosService, 'cerrarSesionesDeUsuario'>
  >;
  let correo: jest.Mocked<Pick<CorreoService, 'enviar'>>;
  let servicio: EmpleadosService;

  const repo = (entidad: unknown) => repos.get(entidad)!;

  /** Deja listas las lecturas de una cuenta y cuántos otros Administradores activos hay. */
  function dadaLaCuenta(
    cuenta: ReturnType<typeof crearCuenta>,
    otrosAdministradoresActivos: number,
  ) {
    repo(Empleado).findOne.mockResolvedValue(cuenta.empleado);
    repo(Usuario).findOne.mockResolvedValue(cuenta.usuario);
    repo(Usuario).countBy.mockResolvedValue(otrosAdministradoresActivos);
    repo(Rol).findOne.mockResolvedValue({ id: 'r-admin' });
    repo(Rol).findOneByOrFail.mockImplementation(
      ({ nombre }: { nombre: string }) =>
        Promise.resolve({ id: `r-${nombre}`, nombre }),
    );
  }

  beforeEach(() => {
    repos = new Map<unknown, ReturnType<typeof repositorioFalso>>([
      [Empleado, repositorioFalso()],
      [Usuario, repositorioFalso()],
      [Persona, repositorioFalso()],
      [Rol, repositorioFalso()],
    ]);
    manager = {
      getRepository: (entidad: unknown) => repos.get(entidad),
    } as unknown as EntityManager;
    transaccion = jest.fn((accion: (m: EntityManager) => unknown) =>
      accion(manager),
    );
    dataSource = { manager, transaction: transaccion } as unknown as DataSource;
    personas = { buscarPorEmail: jest.fn().mockResolvedValue(null) };
    usuariosService = {
      cerrarSesionesDeUsuario: jest.fn().mockResolvedValue(undefined),
    };
    correo = { enviar: jest.fn().mockResolvedValue(undefined) };

    servicio = new EmpleadosService(
      repo(Empleado) as never,
      repo(Usuario) as never,
      dataSource,
      personas as unknown as PersonasService,
      usuariosService as unknown as UsuariosService,
      correo as unknown as CorreoService,
    );
  });

  describe('registrar', () => {
    const datos = {
      nombre: 'Ana',
      apellido: 'Paz',
      email: ' Ana@Correo.com ',
      rol: NombreRol.Empleado,
      contrasenaProvisoria: 'Provisoria2026',
    };

    it('rechaza un correo que ya pertenece a otra persona del sistema, sin crear nada', async () => {
      personas.buscarPorEmail.mockResolvedValue({ id: 'otra' } as Persona);
      await expect(servicio.registrar(datos)).rejects.toMatchObject({
        campo: 'email',
        mensaje:
          'El correo electrónico ya pertenece a otro usuario del sistema.',
      });
      expect(transaccion).not.toHaveBeenCalled();
    });

    it('crea persona, cuenta y empleado con la contraseña cifrada y primer ingreso pendiente', async () => {
      const cuenta = crearCuenta(NombreRol.Empleado);
      dadaLaCuenta(cuenta, 1);
      repo(Persona).save.mockResolvedValue(cuenta.persona);

      const ficha = await servicio.registrar(datos);

      expect(personas.buscarPorEmail).toHaveBeenCalledWith('ana@correo.com');
      expect(repo(Persona).create).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'ana@correo.com', telefono: null }),
      );
      const creada = repo(Usuario).create.mock.calls[0][0] as {
        contrasena: string;
        activo: boolean;
      };
      expect(creada.activo).toBe(true);
      expect(creada.contrasena).toMatch(/^\$2[aby]\$/);
      expect(creada.contrasena).not.toContain('Provisoria2026');
      expect(repo(Empleado).create).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'p1',
          estado: 'Activo',
          primerLogin: true,
        }),
      );
      expect(ficha.nombre).toBe('Ana');
    });
  });

  describe('dar de baja', () => {
    it('no deja desactivar al único Administrador activo y no cambia nada', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Administrador), 0);
      await expect(servicio.desactivar('p1')).rejects.toMatchObject({
        mensaje: MENSAJE_BAJA,
      });
      expect(repo(Usuario).update).not.toHaveBeenCalled();
      expect(repo(Empleado).update).not.toHaveBeenCalled();
      expect(usuariosService.cerrarSesionesDeUsuario).not.toHaveBeenCalled();
    });

    it('deja desactivar a un Administrador si queda otro activo', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Administrador), 1);
      await servicio.desactivar('p1');
      expect(repo(Usuario).update).toHaveBeenCalledWith(
        'u1',
        expect.objectContaining({ activo: false }),
      );
    });

    it('al desactivar corta el acceso: inactiva la cuenta, anota la baja y cierra las sesiones', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado), 1);
      await servicio.desactivar('p1');

      expect(repo(Usuario).update).toHaveBeenCalledWith('u1', {
        activo: false,
        tokenRecuperacion: null,
        fechaExpiracionToken: null,
      });
      expect(repo(Empleado).update).toHaveBeenCalledWith(
        'p1',
        expect.objectContaining({
          estado: 'Inactivo',
          fechaBaja: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        }),
      );
      expect(usuariosService.cerrarSesionesDeUsuario).toHaveBeenCalledWith(
        'u1',
        undefined,
        manager,
      );
    });

    it('bloquea la fila del rol Administrador antes de contar, para que dos bajas simultáneas no se crucen', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado), 1);
      await servicio.desactivar('p1');
      expect(repo(Rol).findOne).toHaveBeenCalledWith(
        expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
      );
    });

    it('no desactiva una cuenta que ya está desactivada', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado, false), 1);
      await expect(servicio.desactivar('p1')).rejects.toMatchObject({
        mensaje: 'La cuenta ya está desactivada.',
      });
      expect(repo(Usuario).update).not.toHaveBeenCalled();
    });

    it('un empleado que no existe da 404', async () => {
      repo(Rol).findOne.mockResolvedValue({ id: 'r-admin' });
      repo(Empleado).findOne.mockResolvedValue(null);
      await expect(servicio.desactivar('p1')).rejects.toMatchObject({
        codigo: 'NO_ENCONTRADO',
      });
    });
  });

  describe('modificar', () => {
    it('sin ningún cambio responde que no hay nada para guardar', async () => {
      await expect(servicio.modificar('p1', {})).rejects.toMatchObject({
        mensaje: 'No hay cambios para guardar.',
      });
      expect(transaccion).not.toHaveBeenCalled();
    });

    it('no deja cambiar el rol del único Administrador activo', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Administrador), 0);
      await expect(
        servicio.modificar('p1', { rol: NombreRol.Empleado }),
      ).rejects.toMatchObject({ mensaje: MENSAJE_ROL });
      expect(repo(Usuario).update).not.toHaveBeenCalled();
    });

    it('deja cambiar el rol de un Administrador si queda otro activo', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Administrador), 1);
      await servicio.modificar('p1', { rol: NombreRol.Empleado });
      expect(repo(Usuario).update).toHaveBeenCalledWith('u1', {
        rol: expect.objectContaining({ nombre: 'Empleado' }),
      });
    });

    it('si el rol que pide es el que ya tiene, no cuenta como cambio de rol', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Administrador), 0);
      await expect(
        servicio.modificar('p1', {
          rol: NombreRol.Administrador,
          nombre: 'Anabel',
        }),
      ).resolves.toBeDefined();
      expect(repo(Persona).update).toHaveBeenCalledWith('p1', {
        nombre: 'Anabel',
      });
    });

    it('no deja usar el correo de otra persona, pero sí conservar el propio', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado), 1);
      personas.buscarPorEmail.mockResolvedValue({ id: 'otra' } as Persona);
      await expect(
        servicio.modificar('p1', { email: 'otro@correo.com' }),
      ).rejects.toMatchObject({ campo: 'email' });

      personas.buscarPorEmail.mockResolvedValue({ id: 'p1' } as Persona);
      await expect(
        servicio.modificar('p1', { email: 'ana@correo.com' }),
      ).resolves.toBeDefined();
    });

    it('solo actualiza los datos que se enviaron, con el correo normalizado', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado), 1);
      await servicio.modificar('p1', {
        apellido: 'Gomez',
        email: ' NUEVO@Correo.com ',
      });
      expect(repo(Persona).update).toHaveBeenCalledWith('p1', {
        apellido: 'Gomez',
        email: 'nuevo@correo.com',
      });
    });
  });

  describe('restablecer la contraseña', () => {
    it('genera una provisoria válida, guarda solo su hash, exige el cambio y cierra las sesiones', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado), 1);
      await servicio.modificar('p1', { restablecerContrasena: true });

      const mensaje = correo.enviar.mock.calls[0][0];
      expect(mensaje.para).toBe('ana@correo.com');
      const provisoria = mensaje.texto.match(/\n\n([A-Za-z0-9]{12})\n\n/)![1];
      expect(provisoria).toMatch(REGLA_CONTRASENA);

      const guardado = repo(Usuario).update.mock.calls.find(
        ([, datos]) => 'contrasena' in (datos as object),
      )![1] as { contrasena: string; intentosFallidos: number };
      expect(guardado.contrasena).toMatch(/^\$2[aby]\$/);
      expect(guardado.contrasena).not.toContain(provisoria);
      expect(guardado.intentosFallidos).toBe(0);
      expect(repo(Empleado).update).toHaveBeenCalledWith('p1', {
        primerLogin: true,
      });
      expect(usuariosService.cerrarSesionesDeUsuario).toHaveBeenCalledWith(
        'u1',
        undefined,
        manager,
      );
    });

    it('si el correo no se puede enviar, el error corta la operación para que se revierta', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado), 1);
      correo.enviar.mockRejectedValue(new Error('sin servicio'));
      await expect(
        servicio.modificar('p1', { restablecerContrasena: true }),
      ).rejects.toThrow('sin servicio');
    });

    it('no restablece la contraseña de una cuenta desactivada', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado, false), 1);
      await expect(
        servicio.modificar('p1', { restablecerContrasena: true }),
      ).rejects.toMatchObject({ status: 409 });
      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('con restablecerContrasena en falso no toca la contraseña', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado), 1);
      await servicio.modificar('p1', {
        restablecerContrasena: false,
        nombre: 'Anabel',
      });
      expect(correo.enviar).not.toHaveBeenCalled();
      expect(repo(Usuario).update).not.toHaveBeenCalled();
    });
  });

  describe('reactivar', () => {
    it('reactiva la cuenta con una contraseña provisoria nueva, la envía por correo y exige cambiarla', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado, false), 1);
      repo(Usuario).update.mockResolvedValue({ affected: 1 });

      await servicio.reactivar('p1');

      const [condicion, cambios] = repo(Usuario).update.mock.calls[0] as [
        object,
        {
          contrasena: string;
          activo: boolean;
          intentosFallidos: number;
          bloqueadoHasta: null;
        },
      ];
      expect(condicion).toEqual({ id: 'u1', activo: false });
      expect(cambios).toMatchObject({
        activo: true,
        intentosFallidos: 0,
        bloqueadoHasta: null,
      });
      expect(cambios.contrasena).toMatch(/^\$2[aby]\$/);
      expect(repo(Empleado).update).toHaveBeenCalledWith('p1', {
        estado: 'Activo',
        fechaBaja: null,
        primerLogin: true,
      });

      const mensaje = correo.enviar.mock.calls[0][0];
      expect(mensaje.para).toBe('ana@correo.com');
      const provisoria = mensaje.texto.match(/\n\n([A-Za-z0-9]{12})\n\n/)![1];
      expect(provisoria).toMatch(REGLA_CONTRASENA);
      expect(cambios.contrasena).not.toContain(provisoria);
    });

    it('no reactiva una cuenta que ya está activa', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado, true), 1);
      await expect(servicio.reactivar('p1')).rejects.toMatchObject({
        mensaje: 'La cuenta ya está activa.',
      });
      expect(repo(Usuario).update).not.toHaveBeenCalled();
      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('si otro pedido la reactivó justo antes, no pisa su contraseña ni envía otro correo', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado, false), 1);
      repo(Usuario).update.mockResolvedValue({ affected: 0 });
      await expect(servicio.reactivar('p1')).rejects.toMatchObject({
        mensaje: 'La cuenta ya está activa.',
      });
      expect(repo(Empleado).update).not.toHaveBeenCalled();
      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('si el correo no se puede enviar, el error corta la operación para que se revierta', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado, false), 1);
      repo(Usuario).update.mockResolvedValue({ affected: 1 });
      correo.enviar.mockRejectedValue(new Error('sin servicio'));
      await expect(servicio.reactivar('p1')).rejects.toThrow('sin servicio');
    });

    it('un empleado que no existe da 404', async () => {
      repo(Empleado).findOne.mockResolvedValue(null);
      await expect(servicio.reactivar('p1')).rejects.toMatchObject({
        codigo: 'NO_ENCONTRADO',
      });
    });
  });

  describe('ficha', () => {
    it('informa con el mensaje listo que no se puede desactivar ni cambiar el rol del único Administrador', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Administrador), 0);
      const ficha = await servicio.obtener('p1');
      expect(ficha.restricciones).toEqual({
        desactivar: MENSAJE_BAJA,
        cambiarRol: MENSAJE_ROL,
        reactivar: 'La cuenta ya está activa.',
      });
    });

    it('sin restricciones cuando hay otro Administrador o es un empleado común', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Administrador), 1);
      expect((await servicio.obtener('p1')).restricciones).toEqual({
        desactivar: null,
        cambiarRol: null,
        reactivar: 'La cuenta ya está activa.',
      });
      dadaLaCuenta(crearCuenta(NombreRol.Empleado), 0);
      expect((await servicio.obtener('p1')).restricciones).toEqual({
        desactivar: null,
        cambiarRol: null,
        reactivar: 'La cuenta ya está activa.',
      });
    });

    it('una cuenta desactivada informa que ya lo está', async () => {
      dadaLaCuenta(crearCuenta(NombreRol.Empleado, false), 1);
      const ficha = await servicio.obtener('p1');
      expect(ficha.restricciones.desactivar).toBe(
        'La cuenta ya está desactivada.',
      );
      expect(ficha.restricciones.reactivar).toBeNull();
    });
  });

  describe('buscar', () => {
    const conResultados = (filas: unknown[]) => {
      const consulta = consultaSimulada({
        getManyAndCount: [filas, filas.length],
      });
      Object.assign(repo(Empleado), {
        createQueryBuilder: () => consulta.builder,
      });
      return consulta;
    };

    it('filtra y arma el resumen de quienes tienen cuenta', async () => {
      const cuenta = crearCuenta(NombreRol.Empleado);
      const consulta = conResultados([
        cuenta.empleado,
        { ...cuenta.empleado, id: 'sin-cuenta' },
      ]);
      Object.assign(repo(Usuario), {
        find: jest.fn().mockResolvedValue([cuenta.usuario]),
      });

      const pagina = await servicio.buscar({
        estado: 'Activo',
        busqueda: 'ana',
        pagina: 2,
        limite: 5,
      });

      expect(pagina).toMatchObject({ pagina: 2, limite: 5, total: 2 });
      expect(pagina.items.map((e) => e.id)).toEqual(['p1']);
      expect(consulta.textos()).toContain('persona.nombre ILIKE :texto');
    });

    it('sin resultados no busca cuentas', async () => {
      conResultados([]);
      const buscarCuentas = jest.fn();
      Object.assign(repo(Usuario), { find: buscarCuentas });

      await expect(servicio.buscar({})).resolves.toMatchObject({
        pagina: 1,
        items: [],
      });
      expect(buscarCuentas).not.toHaveBeenCalled();
    });
  });
});
