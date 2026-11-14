import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { estadosPedidoSeed } from '../src/database/seeds/estados-pedido.seed';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import {
  EstadoPedido,
  NombreEstadoPedido,
} from '../src/modules/pedidos-produccion/pedidos/entities/estado-pedido.entity';
import {
  CanalOrigenPedido,
  Pedido,
} from '../src/modules/pedidos-produccion/pedidos/entities/pedido.entity';
import { TipoPedido } from '../src/modules/pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

/** Un apellido que no usa nadie más en la base: todo lo de esta prueba lo lleva. */
const APELLIDO = 'Clientesprueba';
const CLAVE = 'Clave2026';
const CORREO_EMPLEADO = 'clientes.empleado.e2e@sweetvg.test';
const CORREO_ADMIN = 'clientes.admin.e2e@sweetvg.test';
const CORREO_CLIENTE_ONLINE = 'clientes.online.e2e@sweetvg.test';

describe('Clientes para el personal del negocio (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenEmpleado: string;
  let tokenAdmin: string;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarClientes() {
    const deClientes = `SELECT "id" FROM "cliente" WHERE "id" IN (${personas})`;
    await dataSource.query(
      `DELETE FROM "cambio_estado_pedido" WHERE "pedidoId" IN (SELECT "id" FROM "pedido" WHERE "clienteId" IN (${deClientes}))`,
    );
    await dataSource.query(
      `DELETE FROM "pedido" WHERE "clienteId" IN (${deClientes})`,
    );
    await dataSource.query(
      `DELETE FROM "sesion" WHERE "usuarioId" IN (SELECT "id" FROM "usuario" WHERE "personaId" IN (${deClientes}))`,
    );
    await dataSource.query(
      `DELETE FROM "usuario" WHERE "personaId" IN (${deClientes})`,
    );
    await dataSource.query(`DELETE FROM "cliente" WHERE "id" IN (${personas})`);
    await dataSource.query(
      `DELETE FROM "persona" WHERE "id" IN (${personas}) AND "id" NOT IN (SELECT "id" FROM "empleado")`,
    );
  }

  async function limpiarTodo() {
    await limpiarClientes();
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

  async function crearCuenta(
    email: string,
    nombre: string,
    rolNombre: 'Cliente' | 'Empleado' | 'Administrador',
    telefono: string | null = null,
  ) {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: rolNombre });
    const persona = await dataSource
      .getRepository(Persona)
      .save({ nombre, apellido: APELLIDO, telefono, email });
    await dataSource.getRepository(Usuario).save({
      persona,
      rol,
      contrasena: await hashearContrasena(CLAVE),
      activo: true,
    });
    if (rolNombre === 'Cliente') {
      await dataSource.getRepository(Cliente).save({
        id: persona.id,
        estado: 'Activo',
        fechaRegistro: '2026-01-01',
        canalAlta: 'Online',
      });
    } else {
      await dataSource
        .getRepository(Empleado)
        .save({ id: persona.id, fechaAlta: '2026-01-01', primerLogin: false });
    }
    return persona.id;
  }

  const login = (email: string, superficie: 'tienda' | 'panel') =>
    http()
      .post(`/api/auth/${superficie}/login`)
      .send({ email, contrasena: CLAVE });

  // Las pruebas registran varias "Ana" con el mismo apellido: confirman el homónimo salvo que la
  // prueba diga lo contrario.
  const registrar = (datos: Record<string, unknown>, token = tokenEmpleado) =>
    http()
      .post('/api/clientes')
      .set(como(token))
      .send({ apellido: APELLIDO, confirmarHomonimo: true, ...datos });

  async function crearPedido(clienteId: string, estado: NombreEstadoPedido) {
    await dataSource.getRepository(Pedido).save({
      fechaPedido: new Date(),
      fechaEntregaComprometida: new Date('2031-05-10T15:00:00Z'),
      canalOrigen: CanalOrigenPedido.Presencial,
      tipoPedido: TipoPedido.Torta,
      cubierta: 'Crema',
      tematica: null,
      dedicatoria: null,
      notasProduccion: null,
      imagenesReferencia: [],
      montoTotal: 40000,
      porcentajeSena: 50,
      // El plazo que el pedido guarda al crearse (los valores por defecto).
      plazoCancelacionHoras: 24,
      montoSena: 20000,
      fechaLimiteSena: null,
      fechaAcreditacionSena: new Date(),
      notaParaCliente: null,
      motivoCancelacion: null,
      cliente: { id: clienteId },
      estado: await dataSource
        .getRepository(EstadoPedido)
        .findOneByOrFail({ nombre: estado }),
    });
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
    await estadosPedidoSeed.ejecutar(dataSource);

    await limpiarTodo();
    await crearCuenta(CORREO_EMPLEADO, 'Ema', 'Empleado');
    await crearCuenta(CORREO_ADMIN, 'Vane', 'Administrador');
    tokenEmpleado = (await login(CORREO_EMPLEADO, 'panel').expect(200)).body
      .token as string;
    tokenAdmin = (await login(CORREO_ADMIN, 'panel').expect(200)).body
      .token as string;
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  beforeEach(() => limpiarClientes());

  describe('permisos', () => {
    it('sin sesión no se puede', async () => {
      await http().get('/api/clientes').expect(401);
    });

    it('un cliente no puede ver a los demás clientes', async () => {
      await crearCuenta(CORREO_CLIENTE_ONLINE, 'Olga', 'Cliente', '3759000001');
      const { body } = await login(CORREO_CLIENTE_ONLINE, 'tienda').expect(200);
      await http()
        .get('/api/clientes')
        .set(como(body.token as string))
        .expect(403);
    });

    it('un empleado no puede dar de baja ni reactivar', async () => {
      const { body } = await registrar({
        nombre: 'Ana',
        telefono: '3759000002',
      }).expect(201);
      await http()
        .post(`/api/clientes/${body.id}/dar-de-baja`)
        .set(como(tokenEmpleado))
        .send({ confirmar: true })
        .expect(403);
      await http()
        .post(`/api/clientes/${body.id}/reactivar`)
        .set(como(tokenEmpleado))
        .expect(403);
    });
  });

  describe('Registrar Cliente', () => {
    it('registra un cliente presencial con teléfono, correo y nota', async () => {
      const { body } = await registrar({
        nombre: 'Ana',
        telefono: '3759000010',
        email: 'Ana.Clientes@SweetVG.test',
        notaInterna: 'Alérgica a las nueces',
      }).expect(201);

      expect(body).toMatchObject({
        nombre: 'Ana',
        apellido: APELLIDO,
        telefono: '3759000010',
        email: 'ana.clientes@sweetvg.test',
        notaInterna: 'Alérgica a las nueces',
        estado: 'Activo',
        canalAlta: 'Presencial',
        tieneCuentaOnline: false,
      });
    });

    it('exige el teléfono', async () => {
      const { body } = await registrar({ nombre: 'Ana' }).expect(400);
      expect(body.errores.telefono).toBeDefined();
    });

    it('no repite un teléfono', async () => {
      await registrar({ nombre: 'Ana', telefono: '3759000011' }).expect(201);
      const { body } = await registrar({
        nombre: 'Otra',
        telefono: '3759000011',
      }).expect(409);
      expect(body.errores.telefono).toEqual([
        'Ese número de teléfono ya pertenece a otro cliente.',
      ]);
    });

    it('ante un homónimo pide confirmar y muestra las coincidencias, sin distinguir mayúsculas, tildes ni espacios', async () => {
      const original = await registrar({
        nombre: 'Anabela Sofía',
        telefono: '3759000013',
      }).expect(201);

      const { body } = await registrar({
        nombre: '  anabela   sofia ',
        apellido: APELLIDO.toUpperCase(),
        telefono: '3759000014',
        confirmarHomonimo: false,
      }).expect(409);
      expect(body).toMatchObject({
        codigo: 'POSIBLE_DUPLICADO',
        erroresGenerales: [
          'Ya hay un cliente registrado con ese nombre y apellido. Revisá si es la misma persona antes de registrarlo.',
        ],
      });

      const { body: coincidencias } = await http()
        .get('/api/clientes/coincidencias')
        .query({ nombre: 'ANABELA SOFIA', apellido: APELLIDO })
        .set(como(tokenEmpleado))
        .expect(200);
      expect(coincidencias).toHaveLength(1);
      expect(coincidencias[0]).toMatchObject({
        id: original.body.id,
        telefono: '3759000013',
        canalAlta: 'Presencial',
        tieneCuentaOnline: false,
      });

      // Es otra persona: con la confirmación se registra.
      await registrar({
        nombre: 'Anabela Sofía',
        telefono: '3759000014',
      }).expect(201);
    });

    it('un nombre parecido pero distinto no es un homónimo', async () => {
      await registrar({ nombre: 'Brunilda', telefono: '3759000015' }).expect(
        201,
      );
      await registrar({
        nombre: 'Brunilda Inés',
        telefono: '3759000016',
        confirmarHomonimo: false,
      }).expect(201);
    });

    it('no usa el correo de un empleado', async () => {
      const { body } = await registrar({
        nombre: 'Ana',
        telefono: '3759000012',
        email: CORREO_EMPLEADO,
      }).expect(409);
      expect(body.errores.email).toBeDefined();
    });
  });

  describe('Buscar Cliente y Consultar Ficha', () => {
    it('encuentra por parte del teléfono y por nombre y apellido', async () => {
      const { body: ana } = await registrar({
        nombre: 'Anabela',
        telefono: '3759123456',
      }).expect(201);
      await registrar({ nombre: 'Bruno', telefono: '3759000020' }).expect(201);

      const porTelefono = await http()
        .get('/api/clientes')
        .query({ busqueda: '9123' })
        .set(como(tokenEmpleado))
        .expect(200);
      expect(porTelefono.body.items.map((c: { id: string }) => c.id)).toEqual([
        ana.id,
      ]);

      const porNombre = await http()
        .get('/api/clientes')
        .query({ busqueda: `bruno ${APELLIDO}` })
        .set(como(tokenEmpleado))
        .expect(200);
      expect(porNombre.body.total).toBe(1);
    });

    it('un cliente inexistente da 404', async () => {
      await http()
        .get(`/api/clientes/${randomUUID()}`)
        .set(como(tokenEmpleado))
        .expect(404);
    });
  });

  describe('Modificar Datos de Cliente', () => {
    it('cambia el teléfono y borra el correo', async () => {
      const { body: ana } = await registrar({
        nombre: 'Ana',
        telefono: '3759000030',
        email: 'ana.modificar@sweetvg.test',
      }).expect(201);

      const { body } = await http()
        .patch(`/api/clientes/${ana.id}`)
        .set(como(tokenEmpleado))
        .send({
          nombre: 'Ana María',
          apellido: APELLIDO,
          telefono: '3759000031',
          email: '',
        })
        .expect(200);
      expect(body).toMatchObject({
        nombre: 'Ana María',
        telefono: '3759000031',
        email: null,
      });
    });

    it('no cambia el correo de un cliente con cuenta en la tienda', async () => {
      const id = await crearCuenta(
        CORREO_CLIENTE_ONLINE,
        'Olga',
        'Cliente',
        '3759000032',
      );
      const ficha = await http()
        .get(`/api/clientes/${id}`)
        .set(como(tokenEmpleado))
        .expect(200);
      expect(ficha.body.restricciones.cambiarEmail).not.toBeNull();

      const { body } = await http()
        .patch(`/api/clientes/${id}`)
        .set(como(tokenEmpleado))
        .send({
          nombre: 'Olga',
          apellido: APELLIDO,
          telefono: '3759000032',
          email: 'otro.correo@sweetvg.test',
        })
        .expect(409);
      expect(body.errores.email).toBeDefined();
    });
  });

  describe('Dar de Baja y Reactivar Cliente', () => {
    it('la baja corta el acceso a la tienda y la reactivación lo devuelve', async () => {
      const id = await crearCuenta(
        CORREO_CLIENTE_ONLINE,
        'Olga',
        'Cliente',
        '3759000040',
      );
      const { body: sesion } = await login(
        CORREO_CLIENTE_ONLINE,
        'tienda',
      ).expect(200);

      await http()
        .post(`/api/clientes/${id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(200);

      await http()
        .get('/api/auth/yo')
        .set(como(sesion.token as string))
        .expect(401);
      await login(CORREO_CLIENTE_ONLINE, 'tienda').expect(403);

      const { body } = await http()
        .post(`/api/clientes/${id}/reactivar`)
        .set(como(tokenAdmin))
        .expect(200);
      expect(body.estado).toBe('Activo');
      await login(CORREO_CLIENTE_ONLINE, 'tienda').expect(200);
    });

    it('exige confirmar la baja', async () => {
      const { body: ana } = await registrar({
        nombre: 'Ana',
        telefono: '3759000041',
      }).expect(201);
      await http()
        .post(`/api/clientes/${ana.id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({})
        .expect(400);
    });

    it('no da de baja a un cliente con un pedido señado', async () => {
      const { body: ana } = await registrar({
        nombre: 'Ana',
        telefono: '3759000042',
      }).expect(201);
      await crearPedido(ana.id as string, NombreEstadoPedido.Senado);

      const { body } = await http()
        .post(`/api/clientes/${ana.id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(409);
      expect(body.erroresGenerales).toEqual([
        'El cliente posee pedidos activos. Deben resolverse o cancelarse antes de proceder con la baja.',
      ]);
    });

    it('un cliente dado de baja no se puede modificar', async () => {
      const { body: ana } = await registrar({
        nombre: 'Ana',
        telefono: '3759000043',
      }).expect(201);
      await http()
        .post(`/api/clientes/${ana.id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(200);

      await http()
        .patch(`/api/clientes/${ana.id}`)
        .set(como(tokenEmpleado))
        .send({ nombre: 'Ana', apellido: APELLIDO, telefono: '3759000043' })
        .expect(409);
    });
  });

  it('el historial muestra los pedidos del cliente', async () => {
    const { body: ana } = await registrar({
      nombre: 'Ana',
      telefono: '3759000050',
    }).expect(201);
    await crearPedido(ana.id as string, NombreEstadoPedido.Entregado);

    const { body } = await http()
      .get(`/api/clientes/${ana.id}/historial`)
      .set(como(tokenEmpleado))
      .expect(200);
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({
      tipoEtiqueta: 'Pedido personalizado',
      estadoEtiqueta: 'Entregado',
      montoTotal: 40000,
    });
  });
});
