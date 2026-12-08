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
const APELLIDO = 'Historicoprueba';
const CLAVE = 'Clave2026';

describe('Histórico de precios (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenAdmin: string;
  let tokenEmpleado: string;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarTodo() {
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
      'historico.admin.e2e@sweetvg.test',
    );
    tokenEmpleado = await crearUsuario(
      NombreRol.Empleado,
      'historico.empleado.e2e@sweetvg.test',
    );
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  const consultar = (
    ruta: string,
    consulta: Record<string, string> = {},
    token = tokenAdmin,
  ) =>
    http()
      .get(`/api/historico-precios/${ruta}`)
      .query(consulta)
      .set(como(token));
  const SIN_ID = '00000000-0000-4000-8000-000000000000';

  it('busca productos con sus presentaciones e insumos con su unidad', async () => {
    const { body: productos } = await consultar('productos', {
      texto: 'a',
    }).expect(200);
    expect(Array.isArray(productos)).toBe(true);
    for (const producto of productos)
      expect(Array.isArray(producto.presentaciones)).toBe(true);
    const { body: insumos } = await consultar('insumos', { texto: 'a' }).expect(
      200,
    );
    for (const insumo of insumos) expect(typeof insumo.unidad).toBe('string');
  });

  it('muestra el histórico de una presentación, del más reciente al más antiguo', async () => {
    const { body: productos } = await consultar('productos', {
      texto: '',
    }).expect(200);
    const presentacion = productos.flatMap(
      (p: { presentaciones: { id: string }[] }) => p.presentaciones,
    )[0];
    if (!presentacion) return;
    const { body } = await consultar(
      `presentaciones/${presentacion.id}`,
    ).expect(200);
    expect(body.presentacion.id).toBe(presentacion.id);
    expect(body.periodo.hasta >= body.periodo.desde).toBe(true);
    const fechas = body.registros.map(
      (r: { fechaDesde: string }) => r.fechaDesde,
    );
    expect(fechas).toEqual(
      [...fechas].sort((a: string, b: string) => b.localeCompare(a)),
    );
    if (body.vigente) expect(body.vigente.fechaHasta).toBeNull();
  });

  it('muestra el histórico de un insumo', async () => {
    const { body: insumos } = await consultar('insumos', { texto: '' }).expect(
      200,
    );
    if (insumos.length === 0) return;
    const { body } = await consultar(`insumos/${insumos[0].id}`).expect(200);
    expect(body.insumo.id).toBe(insumos[0].id);
    for (const registro of body.registros)
      expect(registro.origenEtiqueta).toBeTruthy();
  });

  it('valida el período y lo que no existe', async () => {
    const { body } = await consultar(`insumos/${SIN_ID}`, {
      desde: '2026-05-01',
      hasta: '2026-04-01',
    }).expect(404);
    expect(body).toBeDefined();
    const { body: productos } = await consultar('productos', {
      texto: '',
    }).expect(200);
    const presentacion = productos.flatMap(
      (p: { presentaciones: { id: string }[] }) => p.presentaciones,
    )[0];
    if (presentacion) {
      const { body: alReves } = await consultar(
        `presentaciones/${presentacion.id}`,
        {
          desde: '2026-05-01',
          hasta: '2026-04-01',
        },
      ).expect(422);
      expect(alReves.errores.hasta).toEqual([
        'La fecha hasta no puede ser anterior a la fecha desde.',
      ]);
    }
    await consultar(`presentaciones/${SIN_ID}`).expect(404);
  });

  it('solo el Administrador consulta el histórico', async () => {
    await consultar('productos', {}, tokenEmpleado).expect(403);
  });
});
