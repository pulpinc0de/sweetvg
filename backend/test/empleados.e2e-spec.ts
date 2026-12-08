import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import {
  CorreoService,
  MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import {
  CanalAlta,
  Cliente,
} from '../src/modules/clientes/entities/cliente.entity';
import { EmpleadosService } from '../src/modules/seguridad-acceso/empleados/empleados.service';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const DOMINIO = '@sweetvg.test';
const PREFIJO = 'prueba.empleados.';
const email = (nombre: string) => `${PREFIJO}${nombre}${DOMINIO}`;
const CLAVE = 'Clave2026';
const PROVISORIA = 'Provisoria2026';

describe('Gestión de empleados (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let correos: MensajeCorreo[];

  const http = () => request(app.getHttpServer());
  const ingresar = async (correo: string, contrasena = CLAVE) => {
    const respuesta = await http()
      .post('/api/auth/panel/login')
      .send({ email: correo, contrasena })
      .expect(200);
    return respuesta.body.token as string;
  };
  const como = (token: string) => ({
    get: (ruta: string) =>
      http().get(ruta).set('Authorization', `Bearer ${token}`),
    post: (ruta: string, cuerpo: object = {}) =>
      http().post(ruta).set('Authorization', `Bearer ${token}`).send(cuerpo),
    patch: (ruta: string, cuerpo: object) =>
      http().patch(ruta).set('Authorization', `Bearer ${token}`).send(cuerpo),
  });

  async function limpiar() {
    const ids = (
      await dataSource.query(`SELECT id FROM persona WHERE email LIKE $1`, [
        `${PREFIJO}%`,
      ])
    ).map((fila: { id: string }) => fila.id);
    if (ids.length === 0) return;
    await dataSource.query(`DELETE FROM usuario WHERE "personaId" = ANY($1)`, [
      ids,
    ]);
    await dataSource.query(`DELETE FROM empleado WHERE id = ANY($1)`, [ids]);
    await dataSource.query(`DELETE FROM cliente WHERE id = ANY($1)`, [ids]);
    await dataSource.query(`DELETE FROM persona WHERE id = ANY($1)`, [ids]);
  }

  async function crearCuenta(
    nombre: string,
    nombreRol: 'Administrador' | 'Empleado',
    opciones: { apellido?: string; primerLogin?: boolean } = {},
  ) {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: nombreRol });
    const persona = await dataSource.getRepository(Persona).save({
      nombre,
      apellido: opciones.apellido ?? 'Prueba',
      telefono: null,
      email: email(nombre.toLowerCase()),
    });
    await dataSource.getRepository(Usuario).save({
      persona,
      rol,
      contrasena: await hashearContrasena(CLAVE),
    });
    await dataSource.getRepository(Empleado).save({
      id: persona.id,
      fechaAlta: '2026-01-01',
      primerLogin: opciones.primerLogin ?? false,
    });
    return persona;
  }

  const datosNuevos = (cambios: Record<string, unknown> = {}) => ({
    nombre: 'Nuevo',
    apellido: 'Empleado',
    email: email('nuevo'),
    rol: 'Empleado',
    contrasenaProvisoria: PROVISORIA,
    ...cambios,
  });

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CorreoService)
      .useValue({
        enviar: (mensaje: MensajeCorreo) => {
          correos.push(mensaje);
          return Promise.resolve();
        },
      })
      .overrideProvider(ThrottlerStorage)
      .useValue({
        increment: () =>
          Promise.resolve({
            totalHits: 1,
            timeToExpire: 0,
            isBlocked: false,
            timeToBlockExpire: 0,
          }),
      })
      .compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await limpiar();
    await app.close();
  });

  beforeEach(async () => {
    correos = [];
    await limpiar();
  });

  describe('permisos', () => {
    it('sin sesión no se puede', async () => {
      const respuesta = await http().get('/api/empleados').expect(401);
      expect(respuesta.body.codigo).toBe('SESION_REQUERIDA');
    });

    it('un empleado común no puede ver ni gestionar usuarios', async () => {
      const comun = await crearCuenta('Comun', 'Empleado');
      const token = await ingresar(comun.email!);
      for (const respuesta of [
        await como(token).get('/api/empleados'),
        await como(token).get(`/api/empleados/${comun.id}`),
        await como(token).post('/api/empleados', datosNuevos()),
        await como(token).patch(`/api/empleados/${comun.id}`, { nombre: 'X' }),
        await como(token).post(`/api/empleados/${comun.id}/desactivar`, {
          confirmar: true,
        }),
      ]) {
        expect(respuesta.status).toBe(403);
        expect(respuesta.body.codigo).toBe('SIN_PERMISO');
      }
    });
  });

  describe('registrar', () => {
    it('crea la cuenta activa, con la contraseña provisoria, y no devuelve ninguna clave', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const token = await ingresar(admin.email!);

      const respuesta = await como(token)
        .post('/api/empleados', datosNuevos())
        .expect(201);

      expect(respuesta.body).toMatchObject({
        nombre: 'Nuevo',
        apellido: 'Empleado',
        email: email('nuevo'),
        rol: 'Empleado',
        estado: 'Activo',
        debeCambiarContrasena: true,
        fechaBaja: null,
      });
      expect(JSON.stringify(respuesta.body)).not.toContain(PROVISORIA);
      expect(Object.keys(respuesta.body)).not.toContain('contrasena');

      // El empleado entra con la contraseña provisoria y se le pide cambiarla.
      const login = await http()
        .post('/api/auth/panel/login')
        .send({ email: email('nuevo'), contrasena: PROVISORIA })
        .expect(200);
      expect(login.body.usuario).toMatchObject({
        rol: 'Empleado',
        cambioObligatorio: true,
      });
    });

    it('puede crear otro Administrador', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const token = await ingresar(admin.email!);
      const respuesta = await como(token)
        .post('/api/empleados', datosNuevos({ rol: 'Administrador' }))
        .expect(201);
      expect(respuesta.body.rol).toBe('Administrador');
    });

    it('no admite un correo que ya pertenece a otro usuario', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const token = await ingresar(admin.email!);
      const respuesta = await como(token)
        .post('/api/empleados', datosNuevos({ email: admin.email }))
        .expect(409);
      expect(respuesta.body.errores.email).toEqual([
        'El correo electrónico ya pertenece a otro usuario del sistema.',
      ]);
    });

    it('no admite el correo de un cliente', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const cliente = await dataSource.getRepository(Persona).save({
        nombre: 'Cli',
        apellido: 'Ente',
        telefono: null,
        email: email('cliente'),
      });
      await dataSource.getRepository(Cliente).save({
        id: cliente.id,
        fechaRegistro: '2026-01-01',
        canalAlta: CanalAlta.Presencial,
      });
      const token = await ingresar(admin.email!);
      await como(token)
        .post('/api/empleados', datosNuevos({ email: email('cliente') }))
        .expect(409);
    });

    it('señala cada dato inválido junto a su campo', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const token = await ingresar(admin.email!);
      const respuesta = await como(token)
        .post('/api/empleados', {
          nombre: '',
          apellido: ' ',
          email: 'no-es-un-correo',
          rol: 'Cliente',
          contrasenaProvisoria: 'corta',
        })
        .expect(400);
      expect(respuesta.body.codigo).toBe('DATOS_INVALIDOS');
      expect(Object.keys(respuesta.body.errores).sort()).toEqual(
        ['apellido', 'contrasenaProvisoria', 'email', 'nombre', 'rol'].sort(),
      );
    });
  });

  describe('buscar y consultar', () => {
    beforeEach(async () => {
      await crearCuenta('Admin', 'Administrador');
      await crearCuenta('Ana', 'Empleado', { apellido: 'Paz' });
      await crearCuenta('Beto', 'Empleado', { apellido: 'Rios' });
    });

    const buscar = async (consulta: string) => {
      const token = await ingresar(email('admin'));
      return como(token).get(`/api/empleados?${consulta}`).expect(200);
    };

    it('encuentra por nombre, apellido, nombre completo o correo, sin importar mayúsculas', async () => {
      for (const texto of ['ana', 'PAZ', 'Ana Paz', 'prueba.empleados.ana']) {
        const { body } = await buscar(`busqueda=${encodeURIComponent(texto)}`);
        expect(body.items.map((e: { nombre: string }) => e.nombre)).toEqual([
          'Ana',
        ]);
      }
    });

    it('muestra nombre, correo, rol y estado de cada coincidencia', async () => {
      const { body } = await buscar('busqueda=beto');
      expect(body.items[0]).toMatchObject({
        nombre: 'Beto',
        apellido: 'Rios',
        email: email('beto'),
        rol: 'Empleado',
        estado: 'Activo',
      });
    });

    it('sin coincidencias devuelve la lista vacía', async () => {
      const { body } = await buscar('busqueda=zzzzzz');
      expect(body).toMatchObject({ items: [], total: 0 });
    });

    it('trata los comodines como texto común', async () => {
      const { body } = await buscar('busqueda=%25');
      expect(body.total).toBe(0);
    });

    it('ordena por apellido y pagina', async () => {
      const primera = await buscar(
        'busqueda=prueba.empleados&limite=2&pagina=1',
      );
      const segunda = await buscar(
        'busqueda=prueba.empleados&limite=2&pagina=2',
      );
      expect(primera.body).toMatchObject({ total: 3, pagina: 1, limite: 2 });
      expect(
        primera.body.items.map((e: { apellido: string }) => e.apellido),
      ).toEqual(['Paz', 'Prueba']);
      expect(
        segunda.body.items.map((e: { apellido: string }) => e.apellido),
      ).toEqual(['Rios']);
    });

    it('filtra por estado', async () => {
      const ana = await dataSource
        .getRepository(Persona)
        .findOneByOrFail({ email: email('ana') });
      await dataSource
        .getRepository(Empleado)
        .update(ana.id, { estado: 'Inactivo' });
      const inactivos = await buscar(
        'busqueda=prueba.empleados&estado=Inactivo',
      );
      expect(
        inactivos.body.items.map((e: { nombre: string }) => e.nombre),
      ).toEqual(['Ana']);
      const activos = await buscar('busqueda=prueba.empleados&estado=Activo');
      expect(activos.body.total).toBe(2);
    });

    it('rechaza parámetros inválidos', async () => {
      const token = await ingresar(email('admin'));
      const respuesta = await como(token)
        .get('/api/empleados?pagina=0&limite=1000&estado=Otro')
        .expect(400);
      expect(Object.keys(respuesta.body.errores).sort()).toEqual([
        'estado',
        'limite',
        'pagina',
      ]);
    });

    it('la ficha trae los datos completos', async () => {
      const ana = await dataSource
        .getRepository(Persona)
        .findOneByOrFail({ email: email('ana') });
      const token = await ingresar(email('admin'));
      const { body } = await como(token)
        .get(`/api/empleados/${ana.id}`)
        .expect(200);
      expect(body).toMatchObject({
        id: ana.id,
        nombre: 'Ana',
        rol: 'Empleado',
        estado: 'Activo',
        fechaAlta: '2026-01-01',
        debeCambiarContrasena: false,
        restricciones: {
          desactivar: null,
          cambiarRol: null,
          reactivar: 'La cuenta ya está activa.',
        },
      });
    });

    it('un empleado que no existe responde 404 y un identificador mal escrito, 400', async () => {
      const token = await ingresar(email('admin'));
      const noExiste = await como(token)
        .get('/api/empleados/00000000-0000-4000-8000-000000000000')
        .expect(404);
      expect(noExiste.body.codigo).toBe('NO_ENCONTRADO');
      await como(token).get('/api/empleados/no-es-un-id').expect(400);
    });
  });

  describe('modificar', () => {
    it('cambia nombre, apellido y correo', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const token = await ingresar(admin.email!);

      const { body } = await como(token)
        .patch(`/api/empleados/${ana.id}`, {
          nombre: '  Anabel ',
          apellido: 'Paz',
          email: email('anabel').toUpperCase(),
        })
        .expect(200);

      expect(body).toMatchObject({
        nombre: 'Anabel',
        apellido: 'Paz',
        email: email('anabel'),
      });
      await http()
        .post('/api/auth/panel/login')
        .send({ email: email('anabel'), contrasena: CLAVE })
        .expect(200);
    });

    it('permite conservar el propio correo', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const token = await ingresar(admin.email!);
      await como(token)
        .patch(`/api/empleados/${ana.id}`, {
          email: ana.email,
          nombre: 'Anita',
        })
        .expect(200);
    });

    it('no admite el correo de otro usuario', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const token = await ingresar(admin.email!);
      const respuesta = await como(token)
        .patch(`/api/empleados/${ana.id}`, { email: admin.email })
        .expect(409);
      expect(respuesta.body.errores.email).toBeDefined();
    });

    it('no deja datos obligatorios vacíos ni un pedido sin cambios', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const token = await ingresar(admin.email!);
      const vacio = await como(token)
        .patch(`/api/empleados/${ana.id}`, {
          nombre: '',
          apellido: ' ',
          email: '',
        })
        .expect(400);
      expect(Object.keys(vacio.body.errores).sort()).toEqual([
        'apellido',
        'email',
        'nombre',
      ]);
      const sinCambios = await como(token)
        .patch(`/api/empleados/${ana.id}`, {})
        .expect(400);
      expect(sinCambios.body.erroresGenerales).toEqual([
        'No hay cambios para guardar.',
      ]);
    });

    it('un cambio de rol rige de inmediato, con la misma sesión', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const tokenAdmin = await ingresar(admin.email!);
      const tokenAna = await ingresar(ana.email!);
      await como(tokenAna).get('/api/empleados').expect(403);

      await como(tokenAdmin)
        .patch(`/api/empleados/${ana.id}`, { rol: 'Administrador' })
        .expect(200);
      await como(tokenAna).get('/api/empleados').expect(200);

      // Y se puede volver atrás, porque queda otro Administrador.
      await como(tokenAdmin)
        .patch(`/api/empleados/${ana.id}`, { rol: 'Empleado' })
        .expect(200);
      await como(tokenAna).get('/api/empleados').expect(403);
    });

    it('rechaza un rol que no es del panel', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const token = await ingresar(admin.email!);
      const respuesta = await como(token)
        .patch(`/api/empleados/${ana.id}`, { rol: 'Cliente' })
        .expect(400);
      expect(respuesta.body.errores.rol).toBeDefined();
    });

    it('restablecer la contraseña genera una provisoria, la envía por correo y cierra las sesiones', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const tokenAdmin = await ingresar(admin.email!);
      const tokenAnaViejo = await ingresar(ana.email!);

      const { body } = await como(tokenAdmin)
        .patch(`/api/empleados/${ana.id}`, { restablecerContrasena: true })
        .expect(200);

      expect(body.debeCambiarContrasena).toBe(true);
      expect(correos).toHaveLength(1);
      expect(correos[0].para).toBe(ana.email);
      const provisoria = correos[0].texto.match(
        /\n\n([A-Za-z0-9]{12})\n\n/,
      )![1];
      expect(provisoria).toMatch(/[A-Za-z]/);
      expect(provisoria).toMatch(/\d/);
      expect(JSON.stringify(body)).not.toContain(provisoria);

      await como(tokenAnaViejo).get('/api/auth/yo').expect(401);
      await http()
        .post('/api/auth/panel/login')
        .send({ email: ana.email, contrasena: CLAVE })
        .expect(401);
      const login = await http()
        .post('/api/auth/panel/login')
        .send({ email: ana.email, contrasena: provisoria })
        .expect(200);
      expect(login.body.usuario.cambioObligatorio).toBe(true);
    });

    it('no restablece la contraseña de una cuenta desactivada', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const token = await ingresar(admin.email!);
      await como(token)
        .post(`/api/empleados/${ana.id}/desactivar`, { confirmar: true })
        .expect(200);
      await como(token)
        .patch(`/api/empleados/${ana.id}`, { restablecerContrasena: true })
        .expect(409);
      expect(correos).toHaveLength(0);
    });
  });

  describe('dar de baja', () => {
    it('desactiva la cuenta, impide el ingreso y cierra las sesiones abiertas', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const tokenAdmin = await ingresar(admin.email!);
      const tokenAna = await ingresar(ana.email!);
      await como(tokenAna).get('/api/auth/yo').expect(200);

      const { body } = await como(tokenAdmin)
        .post(`/api/empleados/${ana.id}/desactivar`, { confirmar: true })
        .expect(200);

      expect(body).toMatchObject({ estado: 'Inactivo' });
      expect(body.fechaBaja).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(body.restricciones.desactivar).toBe(
        'La cuenta ya está desactivada.',
      );
      await como(tokenAna).get('/api/auth/yo').expect(401);
      const login = await http()
        .post('/api/auth/panel/login')
        .send({ email: ana.email, contrasena: CLAVE })
        .expect(403);
      expect(login.body.erroresGenerales[0]).toContain('suspendido');
    });

    it('conserva sus datos: sigue figurando en las búsquedas como inactivo', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const token = await ingresar(admin.email!);
      await como(token)
        .post(`/api/empleados/${ana.id}/desactivar`, { confirmar: true })
        .expect(200);
      const { body } = await como(token)
        .get('/api/empleados?busqueda=prueba.empleados.ana')
        .expect(200);
      expect(body.items[0]).toMatchObject({
        nombre: 'Ana',
        estado: 'Inactivo',
      });
    });

    it('exige la confirmación expresa', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const token = await ingresar(admin.email!);
      for (const cuerpo of [{}, { confirmar: false }]) {
        const respuesta = await como(token)
          .post(`/api/empleados/${ana.id}/desactivar`, cuerpo)
          .expect(400);
        expect(respuesta.body.errores.confirmar).toEqual([
          'Tenés que confirmar la desactivación.',
        ]);
      }
      const ficha = await como(token)
        .get(`/api/empleados/${ana.id}`)
        .expect(200);
      expect(ficha.body.estado).toBe('Activo');
    });

    it('no se puede desactivar dos veces', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const token = await ingresar(admin.email!);
      await como(token)
        .post(`/api/empleados/${ana.id}/desactivar`, { confirmar: true })
        .expect(200);
      const segunda = await como(token)
        .post(`/api/empleados/${ana.id}/desactivar`, { confirmar: true })
        .expect(409);
      expect(segunda.body.erroresGenerales).toEqual([
        'La cuenta ya está desactivada.',
      ]);
    });

    it('un Administrador puede darse de baja a sí mismo si queda otro activo', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      await crearCuenta('Otro', 'Administrador');
      const token = await ingresar(admin.email!);
      await como(token)
        .post(`/api/empleados/${admin.id}/desactivar`, { confirmar: true })
        .expect(200);
      await como(token).get('/api/auth/yo').expect(401);
    });
  });

  describe('reactivar', () => {
    it('devuelve el acceso con una contraseña provisoria nueva, enviada por correo', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const tokenAdmin = await ingresar(admin.email!);
      await como(tokenAdmin)
        .post(`/api/empleados/${ana.id}/desactivar`, { confirmar: true })
        .expect(200);
      correos = [];

      const { body } = await como(tokenAdmin)
        .post(`/api/empleados/${ana.id}/reactivar`)
        .expect(200);

      expect(body).toMatchObject({
        estado: 'Activo',
        fechaBaja: null,
        rol: 'Empleado',
        debeCambiarContrasena: true,
      });
      expect(body.restricciones).toEqual({
        desactivar: null,
        cambiarRol: null,
        reactivar: 'La cuenta ya está activa.',
      });
      expect(correos).toHaveLength(1);
      expect(correos[0].para).toBe(ana.email);
      const provisoria = correos[0].texto.match(
        /\n\n([A-Za-z0-9]{12})\n\n/,
      )![1];
      expect(JSON.stringify(body)).not.toContain(provisoria);

      // La clave de antes ya no sirve; la provisoria sí, y obliga a cambiarla.
      await http()
        .post('/api/auth/panel/login')
        .send({ email: ana.email, contrasena: CLAVE })
        .expect(401);
      const login = await http()
        .post('/api/auth/panel/login')
        .send({ email: ana.email, contrasena: provisoria })
        .expect(200);
      expect(login.body.usuario).toMatchObject({
        rol: 'Empleado',
        cambioObligatorio: true,
      });
    });

    it('conserva el rol que tenía y se puede volver a dar de baja', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const otro = await crearCuenta('Otro', 'Administrador');
      const token = await ingresar(admin.email!);
      await como(token)
        .post(`/api/empleados/${otro.id}/desactivar`, { confirmar: true })
        .expect(200);
      const { body } = await como(token)
        .post(`/api/empleados/${otro.id}/reactivar`)
        .expect(200);
      expect(body.rol).toBe('Administrador');
      await como(token)
        .post(`/api/empleados/${otro.id}/desactivar`, { confirmar: true })
        .expect(200);
    });

    it('levanta el bloqueo por intentos fallidos que tuviera', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const token = await ingresar(admin.email!);
      await dataSource.query(
        `UPDATE usuario SET "bloqueadoHasta" = now() + interval '15 minutes', activo = false
         WHERE "personaId" = $1`,
        [ana.id],
      );
      await dataSource.query(
        `UPDATE empleado SET estado = 'Inactivo' WHERE id = $1`,
        [ana.id],
      );
      await como(token).post(`/api/empleados/${ana.id}/reactivar`).expect(200);
      const [{ bloqueadoHasta }] = await dataSource.query(
        `SELECT "bloqueadoHasta" FROM usuario WHERE "personaId" = $1`,
        [ana.id],
      );
      expect(bloqueadoHasta).toBeNull();
    });

    it('no reactiva una cuenta que ya está activa y no envía nada', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const ana = await crearCuenta('Ana', 'Empleado');
      const token = await ingresar(admin.email!);
      const respuesta = await como(token)
        .post(`/api/empleados/${ana.id}/reactivar`)
        .expect(409);
      expect(respuesta.body.erroresGenerales).toEqual([
        'La cuenta ya está activa.',
      ]);
      expect(correos).toHaveLength(0);
      await ingresar(ana.email!);
    });

    it('solo el Administrador puede reactivar', async () => {
      const comun = await crearCuenta('Comun', 'Empleado');
      const token = await ingresar(comun.email!);
      const respuesta = await como(token)
        .post(`/api/empleados/${comun.id}/reactivar`)
        .expect(403);
      expect(respuesta.body.codigo).toBe('SIN_PERMISO');
    });

    it('un empleado que no existe da 404', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const token = await ingresar(admin.email!);
      await como(token)
        .post('/api/empleados/00000000-0000-4000-8000-000000000000/reactivar')
        .expect(404);
    });
  });

  describe('el sistema siempre conserva un Administrador activo', () => {
    it('con varios Administradores activos ninguna cuenta aparece como única', async () => {
      const admin = await crearCuenta('Admin', 'Administrador');
      const otro = await crearCuenta('Otro', 'Administrador');
      const token = await ingresar(admin.email!);
      for (const cuenta of [admin, otro]) {
        const { body } = await como(token)
          .get(`/api/empleados/${cuenta.id}`)
          .expect(200);
        expect(body.restricciones).toEqual({
          desactivar: null,
          cambiarRol: null,
          reactivar: 'La cuenta ya está activa.',
        });
      }
    });

    it('si hay un único Administrador activo, su ficha lo informa (solo lectura)', async () => {
      const admins = await dataSource.getRepository(Usuario).countBy({
        rol: { nombre: 'Administrador' },
        activo: true,
      });
      if (admins !== 1) return; // Con más de uno en la base no corresponde.
      const unico = await dataSource.getRepository(Usuario).findOneOrFail({
        where: { rol: { nombre: 'Administrador' }, activo: true },
        relations: { persona: true },
      });
      // Se consulta directo al servicio de la aplicación para no necesitar sesión de esa cuenta.
      const ficha = await app.get(EmpleadosService).obtener(unico.persona.id);
      expect(ficha.restricciones.desactivar).toContain(
        'única cuenta con rol Administrador',
      );
      expect(ficha.restricciones.cambiarRol).toContain(
        'única cuenta Administrador',
      );
    });
  });
});
