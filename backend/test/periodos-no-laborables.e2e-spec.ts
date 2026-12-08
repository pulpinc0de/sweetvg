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
const APELLIDO = 'Periodosprueba';
const CLAVE = 'Clave2026';
/** Todo período de la prueba lleva este motivo y cae en 2099, para no bloquear días reales. */
const MOTIVO = 'E2E Períodos';

describe('Períodos no laborables (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenAdmin: string;
  let tokenEmpleado: string;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarTodo() {
    await dataSource.query(
      `DELETE FROM "periodo_no_laborable" WHERE "motivo" LIKE $1`,
      [`${MOTIVO}%`],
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

  const registrar = (datos: Record<string, unknown>, token = tokenAdmin) =>
    http()
      .post('/api/periodos-no-laborables')
      .set(como(token))
      .send({ motivo: MOTIVO, ...datos });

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
      'periodos.admin.e2e@sweetvg.test',
    );
    tokenEmpleado = await crearUsuario(
      NombreRol.Empleado,
      'periodos.empleado.e2e@sweetvg.test',
    );
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  it('el Administrador registra un período, la tienda no avisa con tanta anticipación, y se puede eliminar', async () => {
    const { body } = await registrar({
      fechaDesde: '2099-01-10',
      fechaHasta: '2099-01-20',
    }).expect(201);
    expect(body.periodo).toMatchObject({
      fechaDesde: '2099-01-10',
      fechaHasta: '2099-01-20',
      motivo: MOTIVO,
      restriccionEliminar: null,
    });
    expect(body.pedidosAfectados).toEqual([]);

    const { body: proximos } = await http()
      .get('/api/periodos-no-laborables/proximos')
      .expect(200);
    // Falta mucho: el aviso aparece recién 15 días antes (las fechas igual ya quedan bloqueadas).
    expect(proximos).not.toContainEqual({
      fechaDesde: '2099-01-10',
      fechaHasta: '2099-01-20',
    });
    expect(JSON.stringify(proximos)).not.toContain(MOTIVO);

    await http()
      .delete(`/api/periodos-no-laborables/${body.periodo.id}`)
      .set(como(tokenAdmin))
      .expect(204);
    const { body: lista } = await http()
      .get('/api/periodos-no-laborables')
      .set(como(tokenAdmin))
      .expect(200);
    expect(lista.map((p: { id: string }) => p.id)).not.toContain(
      body.periodo.id,
    );
  });

  it('no deja superponer períodos ni poner el fin antes del inicio', async () => {
    await registrar({
      fechaDesde: '2099-02-10',
      fechaHasta: '2099-02-15',
    }).expect(201);

    const { body: superpuesto } = await registrar({
      fechaDesde: '2099-02-15',
      fechaHasta: '2099-02-18',
    }).expect(409);
    expect(superpuesto.erroresGenerales[0]).toContain(
      'Se superpone con el período del 10/02/2099 al 15/02/2099',
    );

    const { body: alReves } = await registrar({
      fechaDesde: '2099-03-10',
      fechaHasta: '2099-03-01',
    }).expect(422);
    expect(alReves.errores.fechaHasta).toEqual([
      'La fecha de fin debe ser posterior o igual a la fecha de inicio.',
    ]);

    const { body: sinMotivo } = await registrar({
      fechaDesde: '2099-04-01',
      fechaHasta: '2099-04-02',
      motivo: '  ',
    }).expect(400);
    expect(sinMotivo.errores.motivo).toBeDefined();
  });

  it('solo el Administrador administra los períodos', async () => {
    await registrar(
      { fechaDesde: '2099-05-01', fechaHasta: '2099-05-02' },
      tokenEmpleado,
    ).expect(403);
    await http()
      .get('/api/periodos-no-laborables')
      .set(como(tokenEmpleado))
      .expect(403);
  });
});
