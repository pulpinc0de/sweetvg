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
const APELLIDO = 'Reportesprueba';
const CLAVE = 'Clave2026';

describe('Reporte de ventas (e2e)', () => {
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
      'reportes.admin.e2e@sweetvg.test',
    );
    tokenEmpleado = await crearUsuario(
      NombreRol.Empleado,
      'reportes.empleado.e2e@sweetvg.test',
    );
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  const reporte = (consulta: Record<string, string>, token = tokenAdmin) =>
    http().get('/api/reportes/ventas').query(consulta).set(como(token));

  it('sin ventas en el período, todo en cero y sin detalle', async () => {
    const { body } = await reporte({
      desde: '2099-01-01',
      hasta: '2099-01-31',
    }).expect(200);
    expect(body.resumen).toEqual({ cantidad: 0, total: 0, ticketPromedio: 0 });
    expect(body.detalle).toEqual([]);
    expect(body.agrupacion).toBe('dia');
    expect(body.evolucion).toHaveLength(31);
    expect(body.filtros).toMatchObject({ canal: 'Todos', cliente: 'Todos' });
  });

  it('el mes en curso cierra: los canales y el detalle suman el total', async () => {
    const { body } = await reporte({}).expect(200);
    const suma = (montos: number[]) =>
      Math.round(montos.reduce((a, b) => a + b, 0) * 100) / 100;
    expect(suma(body.porCanal.map((c: { total: number }) => c.total))).toBe(
      body.resumen.total,
    );
    expect(suma(body.detalle.map((c: { total: number }) => c.total))).toBe(
      body.resumen.total,
    );
  });

  it('valida el período y los filtros', async () => {
    const { body: alReves } = await reporte({
      desde: '2099-02-10',
      hasta: '2099-02-01',
    }).expect(422);
    expect(alReves.errores.hasta).toEqual([
      'La fecha hasta no puede ser anterior a la fecha desde.',
    ]);
    const { body: categoria } = await reporte({
      categoriaId: '00000000-0000-4000-8000-000000000000',
    }).expect(422);
    expect(categoria.errores.categoriaId).toBeDefined();
    await reporte({ canal: 'Otro' }).expect(400);
  });

  it('descarga el PDF y el Excel', async () => {
    const pdf = await http()
      .get('/api/reportes/ventas/pdf')
      .query({ desde: '2099-01-01', hasta: '2099-01-31' })
      .set(como(tokenAdmin))
      .buffer(true)
      .expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.headers['content-disposition']).toContain(
      'reporte-ventas-2099-01-01-a-2099-01-31.pdf',
    );
    const excel = await http()
      .get('/api/reportes/ventas/excel')
      .query({ desde: '2099-01-01', hasta: '2099-01-31' })
      .set(como(tokenAdmin))
      .expect(200);
    expect(excel.headers['content-type']).toContain('spreadsheetml');
  });

  it('solo el Administrador ve los reportes', async () => {
    await reporte({}, tokenEmpleado).expect(403);
  });
});
