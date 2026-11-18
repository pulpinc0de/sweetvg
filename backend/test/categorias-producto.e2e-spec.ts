import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import {
  NombreRol,
  Rol,
} from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

/** Un apellido que no usa nadie más en la base: los usuarios de esta prueba lo llevan. */
const APELLIDO = 'Categoriasprueba';
const CLAVE = 'Clave2026';

describe('Categorías de producto (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenAdmin: string;
  let tokenEmpleado: string;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarTodo() {
    await dataSource.query(
      `DELETE FROM "categoria_producto" WHERE "nombre" ILIKE $1`,
      [`%${APELLIDO}%`],
    );
    await dataSource.query(
      `DELETE FROM "sesion" WHERE "usuarioId" IN (SELECT "id" FROM "usuario" WHERE "personaId" IN (${personas}))`,
    );
    await dataSource.query(
      `DELETE FROM "usuario" WHERE "personaId" IN (${personas})`,
    );
    await dataSource.query(
      `DELETE FROM "empleado" WHERE "id" IN (${personas})`,
    );
    await dataSource.query(`DELETE FROM "persona" WHERE "id" IN (${personas})`);
  }

  async function crearUsuario(rolNombre: NombreRol, email: string) {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: rolNombre });
    const persona = await dataSource
      .getRepository(Persona)
      .save({ nombre: 'Pía', apellido: APELLIDO, telefono: null, email });
    await dataSource.getRepository(Usuario).save({
      persona,
      rol,
      contrasena: await hashearContrasena(CLAVE),
      activo: true,
    });
    await dataSource
      .getRepository(Empleado)
      .save({ id: persona.id, fechaAlta: '2026-01-01', primerLogin: false });
    return (
      await http()
        .post('/api/auth/panel/login')
        .send({ email, contrasena: CLAVE })
        .expect(200)
    ).body.token as string;
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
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
    await limpiarTodo();
    tokenAdmin = await crearUsuario(
      NombreRol.Administrador,
      'categorias.admin.e2e@sweetvg.test',
    );
    tokenEmpleado = await crearUsuario(
      NombreRol.Empleado,
      'categorias.empleado.e2e@sweetvg.test',
    );
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  const NOMBRE = `Tartas ${APELLIDO}`;
  const RUTA = '/api/productos/categorias';
  const listar = (token = tokenAdmin) => http().get(RUTA).set(como(token));
  const crear = (datos: Record<string, unknown>, token = tokenAdmin) =>
    http().post(RUTA).set(como(token)).send(datos);
  const modificar = (id: string, datos: Record<string, unknown>) =>
    http().patch(`${RUTA}/${id}`).set(como(tokenAdmin)).send(datos);
  let id = '';

  it('crea una categoría y aparece en el listado y en las opciones del producto', async () => {
    const { body } = await crear({
      nombre: `  ${NOMBRE}  `,
      descripcion: 'Tartas frutales y de ricota',
    }).expect(201);
    id = body.id;
    expect(body).toEqual({
      id,
      nombre: NOMBRE,
      descripcion: 'Tartas frutales y de ricota',
      cantidadProductos: 0,
    });
    const { body: lista } = await listar().expect(200);
    expect(lista.map((c: { id: string }) => c.id)).toContain(id);
    const { body: opciones } = await http()
      .get('/api/productos/opciones')
      .set(como(tokenAdmin))
      .expect(200);
    expect(opciones.categorias).toContainEqual({ id, nombre: NOMBRE });
  });

  it('no repite nombres sin importar mayúsculas, tildes ni espacios', async () => {
    const { body } = await crear({
      nombre: NOMBRE.toUpperCase().replace(' ', ''),
    }).expect(422);
    expect(body.errores.nombre[0]).toContain('Ya existe una categoría');
  });

  it('valida los datos de entrada', async () => {
    const { body } = await crear({
      nombre: '',
      descripcion: 'x'.repeat(301),
    }).expect(400);
    expect(body.errores.nombre).toBeDefined();
    expect(body.errores.descripcion).toBeDefined();
  });

  it('modifica el nombre y borra la descripción', async () => {
    const { body } = await modificar(id, {
      nombre: `${NOMBRE} dulces`,
      descripcion: '',
    }).expect(200);
    expect(body).toMatchObject({
      id,
      nombre: `${NOMBRE} dulces`,
      descripcion: null,
    });
    const { body: lista } = await listar().expect(200);
    const existente = lista.find((c: { id: string }) => c.id !== id);
    await modificar(id, { nombre: existente.nombre }).expect(422);
    await modificar('00000000-0000-4000-8000-000000000000', {
      nombre: 'Nada',
    }).expect(404);
  });

  it('solo el Administrador administra las categorías', async () => {
    await listar(tokenEmpleado).expect(403);
    await crear({ nombre: `Otra ${APELLIDO}` }, tokenEmpleado).expect(403);
  });
});
