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
const APELLIDO = 'Auditoriaprueba';
const CLAVE = 'Clave2026';

describe('Auditoría (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenAdmin: string;
  let tokenEmpleado: string;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarTodo() {
    await dataSource.query(`DELETE FROM "proveedor" WHERE "nombre" = $1`, [
      `Proveedor ${APELLIDO}`,
    ]);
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
      'auditoria.admin.e2e@sweetvg.test',
    );
    tokenEmpleado = await crearUsuario(
      NombreRol.Empleado,
      'auditoria.empleado.e2e@sweetvg.test',
    );
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  const consultar = (
    consulta: Record<string, string> = {},
    token = tokenAdmin,
  ) => http().get('/api/auditoria').query(consulta).set(como(token));
  let proveedorId = '';
  let adminId = '';

  it('registra el alta de un dato con quién la hizo, su IP y sus campos', async () => {
    const { body: proveedor } = await http()
      .post('/api/proveedores')
      .set(como(tokenAdmin))
      .send({
        nombre: `Proveedor ${APELLIDO}`,
        email: 'proveedor.auditoria.e2e@sweetvg.test',
        telefono: '3751000000',
      })
      .expect(201);
    proveedorId = proveedor.id;

    const { body } = await consultar({
      entidad: 'Proveedor',
      registro: proveedorId,
    }).expect(200);
    expect(body.items).toHaveLength(1);
    const [alta] = body.items;
    expect(alta).toMatchObject({
      usuario: `Pía ${APELLIDO}`,
      tipo: 'Alta',
      tipoEtiqueta: 'Alta',
      entidadEtiqueta: 'Proveedor',
      registro: proveedorId,
    });
    const { body: detalle } = await http()
      .get(`/api/auditoria/${alta.id}`)
      .set(como(tokenAdmin))
      .expect(200);
    // En la aplicación real llega la IP del cliente a través del proxy; acá, la local.
    expect(detalle.direccionIP).toMatch(/127\.0\.0\.1|::1/);
    expect(detalle.detalle).toContainEqual({
      campo: 'nombre',
      valorAnterior: null,
      valorNuevo: `Proveedor ${APELLIDO}`,
      protegido: false,
    });
  });

  it('una modificación guarda solo lo que cambió, con su valor anterior y nuevo', async () => {
    await http()
      .patch(`/api/proveedores/${proveedorId}`)
      .set(como(tokenAdmin))
      .send({
        nombre: `Proveedor ${APELLIDO}`,
        email: 'proveedor.auditoria.e2e@sweetvg.test',
        telefono: '3751999999',
      })
      .expect(200);
    const { body } = await consultar({
      registro: proveedorId,
      tipo: 'Modificacion',
    }).expect(200);
    expect(body.items).toHaveLength(1);
    const { body: detalle } = await http()
      .get(`/api/auditoria/${body.items[0].id}`)
      .set(como(tokenAdmin))
      .expect(200);
    expect(detalle.detalle).toEqual([
      {
        campo: 'telefono',
        valorAnterior: '3751000000',
        valorNuevo: '3751999999',
        protegido: false,
      },
    ]);
  });

  it('un cambio sin usuario es del Sistema, y las contraseñas nunca se guardan', async () => {
    adminId = (
      await dataSource.query(
        `SELECT u."id" FROM "usuario" u JOIN "persona" p ON p."id" = u."personaId" WHERE p."email" = $1`,
        ['auditoria.admin.e2e@sweetvg.test'],
      )
    )[0].id;
    await dataSource.query(
      `UPDATE "usuario" SET "contrasena" = 'otro-hash' WHERE "id" = $1`,
      [adminId],
    );
    const { body } = await consultar({
      entidad: 'Usuario',
      registro: adminId,
      tipo: 'Modificacion',
    }).expect(200);
    expect(body.items[0].usuario).toBe('Sistema');
    const { body: detalle } = await http()
      .get(`/api/auditoria/${body.items[0].id}`)
      .set(como(tokenAdmin))
      .expect(200);
    expect(detalle.detalle).toEqual([
      {
        campo: 'contrasena',
        valorAnterior: null,
        valorNuevo: null,
        protegido: true,
      },
    ]);
    const guardado = await dataSource.query(
      `SELECT d."valorNuevo" FROM "detalle_auditoria" d WHERE d."auditoriaId" = $1`,
      [body.items[0].id],
    );
    expect(guardado[0].valorNuevo).toBe('[protegido]');
  });

  it('registra los inicios de sesión, los fallidos y las consultas de reportes', async () => {
    await http()
      .post('/api/auth/panel/login')
      .send({
        email: 'auditoria.empleado.e2e@sweetvg.test',
        contrasena: 'incorrecta',
      })
      .expect(401);
    await http().get('/api/reportes/ventas').set(como(tokenAdmin)).expect(200);

    const { body: inicios } = await consultar({
      tipo: 'InicioSesion',
      entidad: 'Usuario',
    }).expect(200);
    expect(
      inicios.items.some(
        (a: { usuario: string }) => a.usuario === `Pía ${APELLIDO}`,
      ),
    ).toBe(true);
    const { body: fallidos } = await consultar({
      tipo: 'InicioSesionFallido',
    }).expect(200);
    expect(fallidos.items[0].usuario).toBe(`Pía ${APELLIDO}`);
    const { body: consultas } = await consultar({
      tipo: 'ConsultaReporte',
      entidad: 'Reporte de ventas',
    }).expect(200);
    expect(consultas.items[0]).toMatchObject({
      usuario: `Pía ${APELLIDO}`,
      campos: 0,
    });
  });

  it('los registros no se pueden modificar ni borrar', async () => {
    const [{ id }] = await dataSource.query(
      `SELECT "id" FROM "auditoria" LIMIT 1`,
    );
    await expect(
      dataSource.query(
        `UPDATE "auditoria" SET "entidadAfectada" = 'X' WHERE "id" = $1`,
        [id],
      ),
    ).rejects.toThrow('no se pueden modificar ni eliminar');
    await expect(
      dataSource.query(`DELETE FROM "auditoria" WHERE "id" = $1`, [id]),
    ).rejects.toThrow('no se pueden modificar ni eliminar');
  });

  it('valida los filtros y ofrece las opciones', async () => {
    const { body } = await consultar({
      desde: '2099-02-10',
      hasta: '2099-02-01',
    }).expect(422);
    expect(body.errores.hasta).toEqual([
      'La fecha hasta no puede ser anterior a la fecha desde.',
    ]);
    await consultar({ tipo: 'Otro' }).expect(400);
    await http()
      .get('/api/auditoria/00000000-0000-4000-8000-000000000000')
      .set(como(tokenAdmin))
      .expect(404);
    const { body: opciones } = await http()
      .get('/api/auditoria/opciones')
      .set(como(tokenAdmin))
      .expect(200);
    expect(opciones.usuarios[0]).toEqual({
      valor: 'sistema',
      etiqueta: 'Sistema',
    });
    expect(opciones.entidades).toContainEqual({
      valor: 'Proveedor',
      etiqueta: 'Proveedor',
    });
  });

  it('solo el Administrador consulta la auditoría', async () => {
    await consultar({}, tokenEmpleado).expect(403);
  });
});
