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
const APELLIDO = 'Reportesrentabilidad';
const CLAVE = 'Clave2026';

describe('Reporte de rentabilidad (e2e)', () => {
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
      'reportes4.admin.e2e@sweetvg.test',
    );
    tokenEmpleado = await crearUsuario(
      NombreRol.Empleado,
      'reportes4.empleado.e2e@sweetvg.test',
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
  ) => http().get(`/api/reportes/${ruta}`).query(consulta).set(como(token));
  const SIN_ID = '00000000-0000-4000-8000-000000000000';

  it('sin ventas en el período no hay datos ni margen', async () => {
    const { body } = await consultar('rentabilidad', {
      desde: '2099-01-01',
      hasta: '2099-01-31',
    }).expect(200);
    expect(body.hayVentas).toBe(false);
    expect(body.productos).toEqual([]);
    expect(body.resumen).toMatchObject({
      ingresos: 0,
      costo: null,
      margen: null,
    });
    expect(body.filtros).toMatchObject({
      canal: 'Todos',
      categoria: 'Todas',
      producto: 'Todos',
    });
    expect(body.senasRetenidas).toEqual({ total: 0, pedidos: [] });
  });

  it('los ingresos del mes coinciden con el total del reporte de ventas', async () => {
    const [{ body: rentabilidad }, { body: ventas }] = await Promise.all([
      consultar('rentabilidad').expect(200),
      consultar('ventas').expect(200),
    ]);
    expect(rentabilidad.resumen.ingresos).toBe(ventas.resumen.total);
    const suma = (montos: number[]) =>
      Math.round(montos.reduce((a, b) => a + b, 0) * 100) / 100;
    expect(
      suma(
        rentabilidad.categorias.map((c: { ingresos: number }) => c.ingresos),
      ),
    ).toBe(rentabilidad.totalProductos.ingresos);
  });

  it('con filtro de categoría no muestra tortas ni señas retenidas', async () => {
    const { body: categorias } = await consultar('categorias').expect(200);
    if (categorias.length === 0) return;
    const { body } = await consultar('rentabilidad', {
      categoriaId: categorias[0].id,
    }).expect(200);
    expect(body.tortas).toBeNull();
    expect(body.senasRetenidas).toBeNull();
    for (const producto of body.productos) {
      expect(producto.categoria).toBe(categorias[0].nombre);
    }
  });

  it('valida el período y los filtros', async () => {
    const { body: alReves } = await consultar('rentabilidad', {
      desde: '2099-02-10',
      hasta: '2099-02-01',
    }).expect(422);
    expect(alReves.errores.hasta).toEqual([
      'La fecha hasta no puede ser anterior a la fecha desde.',
    ]);
    const { body: producto } = await consultar('rentabilidad', {
      productoId: SIN_ID,
    }).expect(422);
    expect(producto.errores.productoId).toEqual([
      'Elegí un producto de la lista.',
    ]);
    await consultar('rentabilidad', { canal: 'Otro' }).expect(400);
  });

  it('ofrece los productos para el filtro', async () => {
    const { body } = await consultar('productos').expect(200);
    expect(Array.isArray(body)).toBe(true);
  });

  it('descarga el PDF y el Excel', async () => {
    const pdf = await consultar('rentabilidad/pdf', {
      desde: '2099-01-01',
      hasta: '2099-01-31',
    })
      .buffer(true)
      .expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.headers['content-disposition']).toContain(
      'reporte-rentabilidad-2099-01-01-a-2099-01-31.pdf',
    );
    const excel = await consultar('rentabilidad/excel').expect(200);
    expect(excel.headers['content-type']).toContain('spreadsheetml');
  });

  it('solo el Administrador ve el reporte', async () => {
    await consultar('rentabilidad', {}, tokenEmpleado).expect(403);
  });
});
