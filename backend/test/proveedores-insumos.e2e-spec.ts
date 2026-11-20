import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { unidadesMedidaSeed } from '../src/database/seeds/unidades-medida.seed';
import { AlmacenamientoService } from '../src/integraciones/almacenamiento/almacenamiento.service';
import { CorreoService } from '../src/integraciones/correo/correo.service';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import {
  NombreRol,
  Rol,
} from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

/** Un apellido que no usa nadie más en la base: los usuarios de esta prueba lo llevan. */
const APELLIDO = 'Depositoprueba';
const CLAVE = 'Clave2026';
const CORREO_EMPLEADO = 'deposito.empleado.e2e@sweetvg.test';
const CORREO_ADMIN = 'deposito.admin.e2e@sweetvg.test';
/** Todo proveedor e insumo de la prueba empieza así, para borrarlos al terminar. */
const PREFIJO = 'E2E Depósito';

interface Unidad {
  id: string;
  nombre: string;
  sigla: string;
}

describe('Proveedores e insumos (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenEmpleado: string;
  let tokenAdmin: string;
  let kilo: Unidad;
  let litro: Unidad;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarDeposito() {
    // Configurar un mínimo mayor que el stock pide cotización (MI-02): se borran primero.
    await dataSource.query(
      `DELETE FROM "solicitud_cotizacion" WHERE "proveedorId" IN (SELECT "id" FROM "proveedor" WHERE "nombre" LIKE $1)`,
      [`${PREFIJO}%`],
    );
    await dataSource.query(`DELETE FROM "insumo" WHERE "nombre" LIKE $1`, [
      `${PREFIJO}%`,
    ]);
    await dataSource.query(`DELETE FROM "proveedor" WHERE "nombre" LIKE $1`, [
      `${PREFIJO}%`,
    ]);
  }

  async function limpiarTodo() {
    await limpiarDeposito();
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

  async function crearUsuario(
    rolNombre: NombreRol,
    nombre: string,
    email: string,
  ) {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: rolNombre });
    const persona = await dataSource
      .getRepository(Persona)
      .save({ nombre, apellido: APELLIDO, telefono: null, email });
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

  const registrarProveedor = (
    datos: Record<string, unknown> = {},
    token = tokenAdmin,
  ) =>
    http()
      .post('/api/proveedores')
      .set(como(token))
      .send({
        nombre: `${PREFIJO} Molino`,
        email: 'molino.e2e@sweetvg.test',
        telefono: '3751000001',
        ...datos,
      });

  const registrarInsumo = (
    datos: Record<string, unknown> = {},
    token = tokenAdmin,
  ) =>
    http()
      .post('/api/insumos')
      .set(como(token))
      .send({
        nombre: `${PREFIJO} Harina`,
        unidadMedidaId: kilo.id,
        esPerecedero: true,
        ...datos,
      });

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
      // La cotización automática (MI-02) manda correos: en la prueba no sale nada a internet.
      .overrideProvider(CorreoService)
      .useValue({ enviar: () => Promise.resolve() })
      .overrideProvider(AlmacenamientoService)
      .useValue({ guardar: () => Promise.resolve() })
      .compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    dataSource = app.get(DataSource);
    await unidadesMedidaSeed.ejecutar(dataSource);

    await limpiarTodo();
    tokenEmpleado = await crearUsuario('Empleado', 'Ema', CORREO_EMPLEADO);
    tokenAdmin = await crearUsuario('Administrador', 'Ada', CORREO_ADMIN);

    const { body } = await http()
      .get('/api/insumos/unidades-medida')
      .set(como(tokenEmpleado))
      .expect(200);
    const unidades = body as Unidad[];
    kilo = unidades.find((u) => u.sigla === 'kg')!;
    litro = unidades.find((u) => u.sigla === 'l')!;
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  beforeEach(() => limpiarDeposito());

  describe('permisos', () => {
    it('sin sesión no se puede', async () => {
      await http().get('/api/proveedores').expect(401);
      await http().get('/api/insumos').expect(401);
    });

    it('el empleado busca y consulta, pero no registra, modifica ni da de baja', async () => {
      const { body: proveedor } = await registrarProveedor().expect(201);
      const { body: insumo } = await registrarInsumo().expect(201);

      await http().get('/api/proveedores').set(como(tokenEmpleado)).expect(200);
      await http()
        .get(`/api/proveedores/${proveedor.id}`)
        .set(como(tokenEmpleado))
        .expect(200);
      await http().get('/api/insumos').set(como(tokenEmpleado)).expect(200);
      await http()
        .get(`/api/insumos/${insumo.id}`)
        .set(como(tokenEmpleado))
        .expect(200);

      await registrarProveedor(
        { nombre: `${PREFIJO} Otro`, email: 'otro.e2e@sweetvg.test' },
        tokenEmpleado,
      ).expect(403);
      await registrarInsumo(
        { nombre: `${PREFIJO} Otro` },
        tokenEmpleado,
      ).expect(403);
      await http()
        .patch(`/api/insumos/${insumo.id}/umbrales`)
        .set(como(tokenEmpleado))
        .send({ stockMinimo: 1, stockMaximo: 2 })
        .expect(403);
      await http()
        .post(`/api/proveedores/${proveedor.id}/dar-de-baja`)
        .set(como(tokenEmpleado))
        .send({ confirmar: true })
        .expect(403);
      await http()
        .post(`/api/insumos/${insumo.id}/dar-de-baja`)
        .set(como(tokenEmpleado))
        .send({ confirmar: true })
        .expect(403);
    });
  });

  describe('Registrar Proveedor', () => {
    it('registra un proveedor activo con el correo en minúscula', async () => {
      const { body } = await registrarProveedor({
        email: 'Molino.E2E@SweetVG.test',
        contacto: 'Carlos',
        observaciones: 'Entrega los martes',
      }).expect(201);
      expect(body).toMatchObject({
        nombre: `${PREFIJO} Molino`,
        email: 'molino.e2e@sweetvg.test',
        contacto: 'Carlos',
        observaciones: 'Entrega los martes',
        activo: true,
        insumos: [],
        restricciones: { modificar: null, darDeBaja: null },
      });
    });

    it('exige nombre, correo válido y teléfono', async () => {
      const { body } = await http()
        .post('/api/proveedores')
        .set(como(tokenAdmin))
        .send({ email: 'no-es-correo', telefono: '12' })
        .expect(400);
      expect(Object.keys(body.errores)).toEqual(
        expect.arrayContaining(['nombre', 'email', 'telefono']),
      );
    });

    it('no repite el nombre (sin importar mayúsculas) ni el correo', async () => {
      await registrarProveedor().expect(201);
      const { body: porNombre } = await registrarProveedor({
        nombre: `${PREFIJO} MOLINO`,
        email: 'distinto.e2e@sweetvg.test',
      }).expect(409);
      expect(porNombre.errores.nombre).toEqual([
        'Ya hay un proveedor registrado con ese nombre.',
      ]);
      const { body: porCorreo } = await registrarProveedor({
        nombre: `${PREFIJO} Distinto`,
      }).expect(409);
      expect(porCorreo.errores.email).toEqual([
        'Ese correo ya pertenece a otro proveedor.',
      ]);
    });
  });

  describe('Buscar y Modificar Proveedor', () => {
    it('busca por parte del nombre y filtra por estado', async () => {
      await registrarProveedor().expect(201);
      const { body } = await http()
        .get('/api/proveedores')
        .query({ busqueda: 'depósito mol', estado: 'Activo' })
        .set(como(tokenEmpleado))
        .expect(200);
      expect(body.items.map((p: { nombre: string }) => p.nombre)).toEqual([
        `${PREFIJO} Molino`,
      ]);
    });

    it('modifica los datos y borra los opcionales vacíos', async () => {
      const { body: creado } = await registrarProveedor({
        contacto: 'Carlos',
      }).expect(201);
      const { body } = await http()
        .patch(`/api/proveedores/${creado.id}`)
        .set(como(tokenAdmin))
        .send({
          nombre: `${PREFIJO} Molino SRL`,
          email: 'nuevo.e2e@sweetvg.test',
          telefono: '3751000099',
          contacto: '',
        })
        .expect(200);
      expect(body).toMatchObject({
        nombre: `${PREFIJO} Molino SRL`,
        email: 'nuevo.e2e@sweetvg.test',
        telefono: '3751000099',
        contacto: null,
      });
    });

    it('no usa el correo de otro proveedor', async () => {
      await registrarProveedor().expect(201);
      const { body: otro } = await registrarProveedor({
        nombre: `${PREFIJO} Otro`,
        email: 'otro.e2e@sweetvg.test',
      }).expect(201);
      const { body } = await http()
        .patch(`/api/proveedores/${otro.id}`)
        .set(como(tokenAdmin))
        .send({
          nombre: `${PREFIJO} Otro`,
          email: 'molino.e2e@sweetvg.test',
          telefono: '3751000002',
        })
        .expect(409);
      expect(body.errores.email).toBeDefined();
    });
  });

  describe('Dar de Baja Proveedor', () => {
    it('no se puede mientras sea el único proveedor activo de un insumo activo', async () => {
      const { body: proveedor } = await registrarProveedor().expect(201);
      await registrarInsumo({ proveedorIds: [proveedor.id] }).expect(201);

      const { body: ficha } = await http()
        .get(`/api/proveedores/${proveedor.id}`)
        .set(como(tokenAdmin))
        .expect(200);
      expect(ficha.insumos).toEqual([
        expect.objectContaining({ nombre: `${PREFIJO} Harina`, activo: true }),
      ]);
      expect(ficha.restricciones.darDeBaja).toContain(`${PREFIJO} Harina`);

      const { body } = await http()
        .post(`/api/proveedores/${proveedor.id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(409);
      expect(body.erroresGenerales[0]).toContain('Agregale otro proveedor');
    });

    it('con otro proveedor activo en el insumo, sí se puede dar de baja', async () => {
      const { body: proveedor } = await registrarProveedor().expect(201);
      const { body: otro } = await registrarProveedor({
        nombre: `${PREFIJO} Distribuidora`,
        email: 'distribuidora.e2e@sweetvg.test',
        telefono: '3751000002',
      }).expect(201);
      await registrarInsumo({ proveedorIds: [proveedor.id, otro.id] }).expect(
        201,
      );

      await http()
        .post(`/api/proveedores/${proveedor.id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(200);
    });

    it('lo da de baja, ya no se puede modificar ni agregar a un insumo', async () => {
      const { body: proveedor } = await registrarProveedor().expect(201);
      await http()
        .post(`/api/proveedores/${proveedor.id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: false })
        .expect(400);

      const { body } = await http()
        .post(`/api/proveedores/${proveedor.id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(200);
      expect(body.activo).toBe(false);
      expect(body.restricciones.modificar).not.toBeNull();

      await http()
        .patch(`/api/proveedores/${proveedor.id}`)
        .set(como(tokenAdmin))
        .send({
          nombre: `${PREFIJO} Molino`,
          email: 'molino.e2e@sweetvg.test',
          telefono: '3751000001',
        })
        .expect(409);
      const { body: error } = await registrarInsumo({
        proveedorIds: [proveedor.id],
      }).expect(422);
      expect(error.errores.proveedorIds).toEqual([
        'Elegí proveedores activos.',
      ]);
    });
  });

  describe('Registrar Insumo', () => {
    it('registra un insumo activo con su unidad, proveedores y umbrales', async () => {
      const { body: proveedor } = await registrarProveedor().expect(201);
      const { body } = await registrarInsumo({
        descripcion: 'Bolsa de 25 kg',
        proveedorIds: [proveedor.id],
        stockMinimo: 10,
        stockMaximo: 50.5,
      }).expect(201);
      expect(body).toMatchObject({
        nombre: `${PREFIJO} Harina`,
        descripcion: 'Bolsa de 25 kg',
        unidad: { sigla: 'kg' },
        esPerecedero: true,
        stockMinimo: 10,
        stockMaximo: 50.5,
        proveedores: [{ id: proveedor.id, activo: true }],
        activo: true,
      });
    });

    it('acepta un insumo sin proveedor ni umbrales', async () => {
      const { body } = await registrarInsumo().expect(201);
      expect(body).toMatchObject({
        proveedores: [],
        stockMinimo: null,
        stockMaximo: null,
      });
    });

    it('no repite el nombre', async () => {
      await registrarInsumo().expect(201);
      const { body } = await registrarInsumo({
        nombre: `${PREFIJO} HARINA`,
      }).expect(409);
      expect(body.errores.nombre).toBeDefined();
    });

    it('exige los dos umbrales juntos y el mínimo menor que el máximo', async () => {
      const { body: soloMinimo } = await registrarInsumo({
        stockMinimo: 5,
      }).expect(422);
      expect(soloMinimo.errores.stockMaximo).toBeDefined();
      const { body: alReves } = await registrarInsumo({
        stockMinimo: 5,
        stockMaximo: 5,
      }).expect(422);
      expect(alReves.errores.stockMinimo).toEqual([
        'El stock mínimo tiene que ser menor que el máximo.',
      ]);
      const { body: negativo } = await registrarInsumo({
        stockMinimo: -1,
        stockMaximo: 5,
      }).expect(400);
      expect(negativo.errores.stockMinimo).toBeDefined();
    });

    it('rechaza una unidad que no existe', async () => {
      const { body } = await registrarInsumo({
        unidadMedidaId: '00000000-0000-4000-8000-000000000000',
      }).expect(422);
      expect(body.errores.unidadMedidaId).toBeDefined();
    });
  });

  describe('Buscar, Modificar y Configurar Umbrales', () => {
    it('busca por nombre del insumo o de uno de sus proveedores', async () => {
      const { body: proveedor } = await registrarProveedor().expect(201);
      await registrarInsumo({ proveedorIds: [proveedor.id] }).expect(201);
      await registrarInsumo({
        nombre: `${PREFIJO} Leche`,
        unidadMedidaId: litro.id,
      }).expect(201);

      const porProveedor = await http()
        .get('/api/insumos')
        .query({ busqueda: `${PREFIJO} Molino` })
        .set(como(tokenEmpleado))
        .expect(200);
      expect(
        porProveedor.body.items.map((i: { nombre: string }) => i.nombre),
      ).toEqual([`${PREFIJO} Harina`]);

      const porNombre = await http()
        .get('/api/insumos')
        .query({ busqueda: `${PREFIJO} lech` })
        .set(como(tokenEmpleado))
        .expect(200);
      expect(porNombre.body.items).toHaveLength(1);
      expect(porNombre.body.items[0].unidad.sigla).toBe('l');
    });

    it('modifica los datos, cambia y quita los proveedores', async () => {
      const { body: proveedor } = await registrarProveedor().expect(201);
      const { body: insumo } = await registrarInsumo({
        descripcion: 'Vieja',
      }).expect(201);

      const { body: conProveedor } = await http()
        .patch(`/api/insumos/${insumo.id}`)
        .set(como(tokenAdmin))
        .send({
          nombre: `${PREFIJO} Harina 000`,
          unidadMedidaId: kilo.id,
          esPerecedero: false,
          proveedorIds: [proveedor.id],
        })
        .expect(200);
      expect(conProveedor).toMatchObject({
        nombre: `${PREFIJO} Harina 000`,
        descripcion: null,
        esPerecedero: false,
        proveedores: [{ id: proveedor.id }],
      });

      const { body: sinProveedor } = await http()
        .patch(`/api/insumos/${insumo.id}`)
        .set(como(tokenAdmin))
        .send({
          nombre: `${PREFIJO} Harina 000`,
          unidadMedidaId: kilo.id,
          esPerecedero: false,
          proveedorIds: [],
        })
        .expect(200);
      expect(sinProveedor.proveedores).toEqual([]);
    });

    it('configura los umbrales y valida su consistencia', async () => {
      const { body: insumo } = await registrarInsumo().expect(201);
      const { body } = await http()
        .patch(`/api/insumos/${insumo.id}/umbrales`)
        .set(como(tokenAdmin))
        .send({ stockMinimo: 2.5, stockMaximo: 12 })
        .expect(200);
      expect(body).toMatchObject({ stockMinimo: 2.5, stockMaximo: 12 });

      await http()
        .patch(`/api/insumos/${insumo.id}/umbrales`)
        .set(como(tokenAdmin))
        .send({ stockMinimo: 12, stockMaximo: 3 })
        .expect(422);
      await http()
        .patch(`/api/insumos/${insumo.id}/umbrales`)
        .set(como(tokenAdmin))
        .send({ stockMinimo: 1.2345, stockMaximo: 3 })
        .expect(400);
    });
  });

  describe('Dar de Baja Insumo', () => {
    it('lo da de baja: ya no se modifica ni se configura, y libera al proveedor', async () => {
      const { body: proveedor } = await registrarProveedor().expect(201);
      const { body: insumo } = await registrarInsumo({
        proveedorIds: [proveedor.id],
      }).expect(201);

      const { body } = await http()
        .post(`/api/insumos/${insumo.id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(200);
      expect(body.activo).toBe(false);
      expect(body.restricciones.modificar).not.toBeNull();

      await http()
        .patch(`/api/insumos/${insumo.id}/umbrales`)
        .set(como(tokenAdmin))
        .send({ stockMinimo: 1, stockMaximo: 2 })
        .expect(409);
      await http()
        .post(`/api/insumos/${insumo.id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(409);

      // Un insumo inactivo no impide dar de baja a su proveedor.
      await http()
        .post(`/api/proveedores/${proveedor.id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(200);
    });
  });

  describe('Reactivar Proveedor e Insumo', () => {
    const darDeBaja = (ruta: string) =>
      http()
        .post(`/api/${ruta}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(200);

    it('reactiva un proveedor; el empleado no puede', async () => {
      const { body: proveedor } = await registrarProveedor().expect(201);
      await darDeBaja(`proveedores/${proveedor.id}`);
      await http()
        .post(`/api/proveedores/${proveedor.id}/reactivar`)
        .set(como(tokenEmpleado))
        .expect(403);

      const { body } = await http()
        .post(`/api/proveedores/${proveedor.id}/reactivar`)
        .set(como(tokenAdmin))
        .expect(200);
      expect(body).toMatchObject({
        activo: true,
        restricciones: { reactivar: 'El proveedor ya está activo.' },
      });
      await http()
        .post(`/api/proveedores/${proveedor.id}/reactivar`)
        .set(como(tokenAdmin))
        .expect(409);
    });

    it('reactiva un insumo con sus umbrales y avisa si todos sus proveedores se dieron de baja', async () => {
      const { body: proveedor } = await registrarProveedor().expect(201);
      const { body: insumo } = await registrarInsumo({
        proveedorIds: [proveedor.id],
        stockMinimo: 1,
        stockMaximo: 4,
      }).expect(201);
      await darDeBaja(`insumos/${insumo.id}`);
      await darDeBaja(`proveedores/${proveedor.id}`);

      const { body } = await http()
        .post(`/api/insumos/${insumo.id}/reactivar`)
        .set(como(tokenAdmin))
        .expect(200);
      expect(body).toMatchObject({
        activo: true,
        stockMinimo: 1,
        stockMaximo: 4,
        proveedores: [{ id: proveedor.id, activo: false }],
      });
      expect(body.aviso).toContain('Ninguno de sus proveedores está activo');
    });

    it('reactiva un insumo sin aviso si su proveedor sigue activo', async () => {
      const { body: proveedor } = await registrarProveedor().expect(201);
      const { body: insumo } = await registrarInsumo({
        proveedorIds: [proveedor.id],
      }).expect(201);
      await darDeBaja(`insumos/${insumo.id}`);

      const { body } = await http()
        .post(`/api/insumos/${insumo.id}/reactivar`)
        .set(como(tokenAdmin))
        .expect(200);
      expect(body.aviso).toBeNull();
      expect(body.proveedores).toMatchObject([{ id: proveedor.id }]);
    });
  });
});
