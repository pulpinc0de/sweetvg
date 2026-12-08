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

/** Un apellido que no usa nadie más en la base: los usuarios y el sabor de esta prueba lo llevan. */
const APELLIDO = 'Recetastortaprueba';
const CLAVE = 'Clave2026';

interface InsumoDisponible {
  id: string;
  nombre: string;
  unidad: { id: string; sigla: string };
  unidadesPermitidas: { id: string; sigla: string }[];
}

describe('Recetas por kilo de sabores y rellenos (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenAdmin: string;
  let tokenEmpleado: string;
  let opcionId: string;
  let disponibles: InsumoDisponible[];

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarTodo() {
    // Borrar la opción borra su receta (y sus insumos) en cascada.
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
      .save({ nombre: 'Rita', apellido: APELLIDO, telefono: null, email });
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

  const ver = (id: string, token = tokenAdmin) =>
    http().get(`/api/recetas-torta/${id}`).set(como(token));
  const guardar = (id: string, insumos: object[]) =>
    http()
      .put(`/api/recetas-torta/${id}`)
      .set(como(tokenAdmin))
      .send({ insumos });
  const delListado = async () =>
    (
      await http().get('/api/recetas-torta').set(como(tokenAdmin)).expect(200)
    ).body.find((o: { id: string }) => o.id === opcionId);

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
      'recetas.torta.admin.e2e@sweetvg.test',
    );
    tokenEmpleado = await crearUsuario(
      NombreRol.Empleado,
      'recetas.torta.empleado.e2e@sweetvg.test',
    );
    const { body } = await http()
      .post('/api/configuracion/opciones-torta')
      .set(como(tokenAdmin))
      .send({ tipo: 'Sabor', nombre: `Chocolate ${APELLIDO}` })
      .expect(201);
    opcionId = body.id;
    disponibles = (await ver(opcionId).expect(200)).body.insumosDisponibles;
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  it('solo el Administrador las ve y las cambia', async () => {
    await http().get('/api/recetas-torta').set(como(tokenEmpleado)).expect(403);
    await ver(opcionId, tokenEmpleado).expect(403);
  });

  it('un sabor nuevo todavía no tiene receta, y se ofrecen los insumos activos con sus unidades', async () => {
    const { body } = await ver(opcionId).expect(200);

    expect(body.opcion).toMatchObject({
      id: opcionId,
      tipo: 'Sabor',
      nombre: `Chocolate ${APELLIDO}`,
    });
    expect(body.insumos).toEqual([]);
    expect(disponibles.length).toBeGreaterThanOrEqual(2);
    expect(disponibles[0].unidadesPermitidas).toContainEqual(
      disponibles[0].unidad,
    );
    expect((await delListado()).cantidadDeInsumos).toBe(0);
  });

  it('guarda los insumos que lleva un kilo y los devuelve ordenados por nombre', async () => {
    const [a, b] = disponibles;

    const { body } = await guardar(opcionId, [
      { insumoId: b.id, cantidad: 0.25, unidadMedidaId: b.unidad.id },
      { insumoId: a.id, cantidad: 3, unidadMedidaId: a.unidad.id },
    ]).expect(200);

    expect(body.insumos).toEqual([
      {
        insumoId: a.id,
        nombre: a.nombre,
        cantidad: 3,
        unidadMedidaId: a.unidad.id,
        sigla: a.unidad.sigla,
      },
      {
        insumoId: b.id,
        nombre: b.nombre,
        cantidad: 0.25,
        unidadMedidaId: b.unidad.id,
        sigla: b.unidad.sigla,
      },
    ]);
    expect((await delListado()).cantidadDeInsumos).toBe(2);
    // Es una receta de una sola escala, de 1 kg, que no pertenece a ningún producto.
    const [receta] = await dataSource.query(
      `SELECT r."productoId", e."unidadesRinde", e."esReferencia" FROM "receta" r
       JOIN "escala_receta" e ON e."recetaId" = r."id" WHERE r."opcionTortaId" = $1`,
      [opcionId],
    );
    expect(receta).toEqual({
      productoId: null,
      unidadesRinde: 1,
      esReferencia: true,
    });
  });

  it('cambiar la receta reemplaza sus insumos', async () => {
    const [a] = disponibles;

    const { body } = await guardar(opcionId, [
      { insumoId: a.id, cantidad: 1.5, unidadMedidaId: a.unidad.id },
    ]).expect(200);

    expect(body.insumos).toHaveLength(1);
    expect(body.insumos[0].cantidad).toBe(1.5);
  });

  it('señala junto al campo un insumo repetido o que no existe', async () => {
    const [a] = disponibles;

    const { body } = await guardar(opcionId, [
      { insumoId: a.id, cantidad: 1, unidadMedidaId: a.unidad.id },
      { insumoId: a.id, cantidad: 2, unidadMedidaId: a.unidad.id },
      {
        insumoId: '00000000-0000-4000-8000-000000000000',
        cantidad: 1,
        unidadMedidaId: a.unidad.id,
      },
    ]).expect(422);

    expect(body.errores['insumos.1.insumoId'][0]).toMatch(/está repetido/);
    expect(body.errores['insumos.2.insumoId']).toEqual([
      'Elegí un insumo activo.',
    ]);
  });

  it('una cantidad que no es mayor a cero se rechaza junto al campo', async () => {
    const [a] = disponibles;

    const { body } = await guardar(opcionId, [
      { insumoId: a.id, cantidad: 0, unidadMedidaId: a.unidad.id },
    ]).expect(400);

    expect(body.errores['insumos.0.cantidad']).toHaveLength(1);
  });

  it('sin insumos, la receta se borra', async () => {
    const { body } = await guardar(opcionId, []).expect(200);

    expect(body.insumos).toEqual([]);
    expect((await delListado()).cantidadDeInsumos).toBe(0);
  });

  it('un sabor que no existe responde "no encontrado"', async () => {
    await ver('00000000-0000-4000-8000-000000000000').expect(404);
  });
});
