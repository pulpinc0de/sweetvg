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
const APELLIDO = 'Opcionesprueba';
const CLAVE = 'Clave2026';

describe('Sabores y rellenos de la torta (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenAdmin: string;
  let tokenEmpleado: string;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarTodo() {
    await dataSource.query(
      `DELETE FROM "opcion_torta" WHERE "nombre" LIKE $1`,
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
      'opciones.admin.e2e@sweetvg.test',
    );
    tokenEmpleado = await crearUsuario(
      NombreRol.Empleado,
      'opciones.empleado.e2e@sweetvg.test',
    );
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  const NOMBRE = `Red velvet ${APELLIDO}`;
  const opciones = (token = tokenAdmin) =>
    http().get('/api/configuracion/opciones-torta').set(como(token));
  const crear = (datos: Record<string, unknown>) =>
    http()
      .post('/api/configuracion/opciones-torta')
      .set(como(tokenAdmin))
      .send(datos);
  const ofrecidos = async () =>
    (
      await http()
        .get('/api/pedidos-presenciales/opciones')
        .set(como(tokenAdmin))
        .expect(200)
    ).body.sabores.map((s: { valor: string }) => s.valor);
  let id = '';

  it('lista los sabores y rellenos de siempre', async () => {
    const { body } = await opciones().expect(200);
    const nombres = body.map((o: { nombre: string }) => o.nombre);
    expect(nombres).toEqual(
      expect.arrayContaining(['Café', 'Limón', 'Dulce de leche', 'Crema Oreo']),
    );
  });

  it('un sabor nuevo se ofrece en los formularios recién cuando tiene receta por kilo, y sin "Otro"', async () => {
    const { body } = await crear({ tipo: 'Sabor', nombre: NOMBRE }).expect(201);
    id = body.id;
    expect(body).toMatchObject({ tipo: 'Sabor', nombre: NOMBRE, activo: true });
    expect(await ofrecidos()).not.toContain(NOMBRE);

    const receta = await http()
      .get(`/api/recetas-torta/${id}`)
      .set(como(tokenAdmin))
      .expect(200);
    const insumo = receta.body.insumosDisponibles[0];
    await http()
      .put(`/api/recetas-torta/${id}`)
      .set(como(tokenAdmin))
      .send({
        insumos: [
          {
            insumoId: insumo.id,
            cantidad: 1,
            unidadMedidaId: insumo.unidad.id,
          },
        ],
      })
      .expect(200);

    const sabores = await ofrecidos();
    expect(sabores).toContain(NOMBRE);
    expect(sabores).not.toContain('Otro');
  });

  it('no repite nombres (sin importar mayúsculas, tildes ni espacios) ni acepta "Otro"', async () => {
    const { body: repetido } = await crear({
      tipo: 'Sabor',
      nombre: 'CAFE',
    }).expect(422);
    expect(repetido.errores.nombre[0]).toContain('Ya existe "Café"');
    const { body: otro } = await crear({
      tipo: 'Relleno',
      nombre: 'otro',
    }).expect(422);
    expect(otro.errores.nombre).toBeDefined();
    await crear({ tipo: 'Cubierta', nombre: 'X' }).expect(400);
  });

  it('una opción desactivada deja de ofrecerse y se puede reactivar', async () => {
    await http()
      .patch(`/api/configuracion/opciones-torta/${id}`)
      .set(como(tokenAdmin))
      .send({ activo: false })
      .expect(200);
    expect(await ofrecidos()).not.toContain(NOMBRE);
    const { body } = await http()
      .patch(`/api/configuracion/opciones-torta/${id}`)
      .set(como(tokenAdmin))
      .send({ activo: true, nombre: `${NOMBRE} intenso` })
      .expect(200);
    expect(body).toMatchObject({ activo: true, nombre: `${NOMBRE} intenso` });
  });

  it('solo el Administrador administra las opciones', async () => {
    await opciones(tokenEmpleado).expect(403);
  });
});
