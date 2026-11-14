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
const APELLIDO = 'Reportescapacidad';
const CLAVE = 'Clave2026';

describe('Reportes de pedidos y capacidad, y de stock y cotizaciones (e2e)', () => {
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
      'reportes3.admin.e2e@sweetvg.test',
    );
    tokenEmpleado = await crearUsuario(
      NombreRol.Empleado,
      'reportes3.empleado.e2e@sweetvg.test',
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

  describe('Estado de pedidos y capacidad', () => {
    it('una semana sin pedidos muestra la lista vacía y la ocupación en cero', async () => {
      const { body } = await consultar('pedidos-capacidad', {
        semana: '2099-01-07',
      }).expect(200);
      expect(body.semana).toEqual({
        desde: '2099-01-05',
        hasta: '2099-01-11',
        esLaActual: false,
      });
      expect(body.pedidos).toEqual([]);
      expect(body.totales).toEqual({ cantidad: 0, montoTotal: 0 });
      expect(body.capacidad).toMatchObject({ pedidos: 0, nivel: 'Normal' });
      expect(body.filtros).toEqual({
        estado: 'Todos',
        cliente: 'Todos',
        incluirTerminados: false,
      });
    });

    it('sin semana muestra la actual, sin entregados ni cancelados', async () => {
      const { body } = await consultar('pedidos-capacidad').expect(200);
      expect(body.semana.esLaActual).toBe(true);
      for (const pedido of body.pedidos) {
        expect(['Entregado', 'Cancelado']).not.toContain(pedido.estado);
      }
      expect(body.totales.cantidad).toBe(body.pedidos.length);
    });

    it('valida los filtros', async () => {
      await consultar('pedidos-capacidad', { estado: 'Cancelado' }).expect(400);
      await consultar('pedidos-capacidad', { semana: '14/11/2026' }).expect(
        400,
      );
      const { body } = await consultar('pedidos-capacidad', {
        clienteId: SIN_ID,
      }).expect(422);
      expect(body.errores.clienteId).toEqual(['Elegí un cliente de la lista.']);
    });

    it('descarga el PDF de la lista', async () => {
      const pdf = await consultar('pedidos-capacidad/pdf', {
        semana: '2099-01-07',
      })
        .buffer(true)
        .expect(200);
      expect(pdf.headers['content-type']).toContain('application/pdf');
      expect(pdf.headers['content-disposition']).toContain(
        'reporte-pedidos-semana-2099-01-05.pdf',
      );
    });
  });

  describe('Stock de insumos', () => {
    it('el resumen cuenta los insumos de la lista por estado', async () => {
      const { body } = await consultar('stock-insumos').expect(200);
      const { total, normal, critico, agotado } = body.resumen;
      expect(total).toBe(body.insumos.length);
      expect(normal + critico + agotado).toBe(total);
    });

    it('filtra por estado', async () => {
      const { body } = await consultar('stock-insumos', {
        estado: 'Critico',
      }).expect(200);
      for (const insumo of body.insumos) expect(insumo.estado).toBe('Critico');
      expect(body.filtros.estado).toBe('Crítico');
    });

    it('valida los filtros', async () => {
      await consultar('stock-insumos', { estado: 'Bajo' }).expect(400);
      const { body } = await consultar('stock-insumos', {
        proveedorId: SIN_ID,
      }).expect(422);
      expect(body.errores.proveedorId).toBeDefined();
    });

    it('descarga el PDF y el Excel', async () => {
      const pdf = await consultar('stock-insumos/pdf').buffer(true).expect(200);
      expect(pdf.headers['content-type']).toContain('application/pdf');
      const excel = await consultar('stock-insumos/excel').expect(200);
      expect(excel.headers['content-type']).toContain('spreadsheetml');
    });
  });

  describe('Historial de solicitudes de cotización', () => {
    it('un período sin solicitudes devuelve la lista vacía', async () => {
      const { body } = await consultar('solicitudes-cotizacion', {
        desde: '2099-01-01',
        hasta: '2099-01-31',
      }).expect(200);
      expect(body.solicitudes).toEqual([]);
      expect(typeof body.haySolicitudes).toBe('boolean');
    });

    it('lista de la más nueva a la más vieja', async () => {
      const { body } = await consultar('solicitudes-cotizacion').expect(200);
      const fechas = body.solicitudes.map(
        (s: { fechaEnvio: string }) => s.fechaEnvio,
      );
      expect(fechas).toEqual(
        [...fechas].sort((a: string, b: string) => b.localeCompare(a)),
      );
    });

    it('valida el período, el estado y el proveedor', async () => {
      const { body } = await consultar('solicitudes-cotizacion', {
        desde: '2099-02-10',
        hasta: '2099-02-01',
      }).expect(422);
      expect(body.errores.hasta).toEqual([
        'La fecha hasta no puede ser anterior a la fecha desde.',
      ]);
      await consultar('solicitudes-cotizacion', {
        estado: 'Respondida',
      }).expect(400);
      await consultar('solicitudes-cotizacion', {
        proveedorId: SIN_ID,
      }).expect(422);
    });

    it('una solicitud que no existe se informa', async () => {
      await consultar(`solicitudes-cotizacion/${SIN_ID}`).expect(404);
    });

    it('descarga el PDF y el Excel', async () => {
      const pdf = await consultar('solicitudes-cotizacion/pdf')
        .buffer(true)
        .expect(200);
      expect(pdf.headers['content-type']).toContain('application/pdf');
      const excel = await consultar('solicitudes-cotizacion/excel').expect(200);
      expect(excel.headers['content-type']).toContain('spreadsheetml');
    });
  });

  it('el filtro de proveedores incluye a todos', async () => {
    const { body } = await consultar('proveedores').expect(200);
    expect(Array.isArray(body)).toBe(true);
  });

  it('solo el Administrador ve estos reportes', async () => {
    await consultar('pedidos-capacidad', {}, tokenEmpleado).expect(403);
    await consultar('stock-insumos', {}, tokenEmpleado).expect(403);
    await consultar('solicitudes-cotizacion', {}, tokenEmpleado).expect(403);
  });
});
