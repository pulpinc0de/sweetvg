import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { catalogoSeed } from '../src/database/seeds/catalogo.seed';
import { configuracionSeed } from '../src/database/seeds/configuracion.seed';
import { estadosPedidoSeed } from '../src/database/seeds/estados-pedido.seed';
import { mediosPagoSeed } from '../src/database/seeds/medios-pago.seed';
import { AlmacenamientoService } from '../src/integraciones/almacenamiento/almacenamiento.service';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import { Producto } from '../src/modules/inventario-catalogo/productos/entities/producto.entity';
import { CambioEstadoPedido } from '../src/modules/pedidos-produccion/pedidos/entities/cambio-estado-pedido.entity';
import { DetallePedido } from '../src/modules/pedidos-produccion/pedidos/entities/detalle-pedido.entity';
import {
  EstadoPedido,
  NombreEstadoPedido,
} from '../src/modules/pedidos-produccion/pedidos/entities/estado-pedido.entity';
import { EstimacionCostoTorta } from '../src/modules/pedidos-produccion/pedidos/entities/estimacion-costo-torta.entity';
import {
  CanalOrigenPedido,
  Pedido,
} from '../src/modules/pedidos-produccion/pedidos/entities/pedido.entity';
import { PisoTorta } from '../src/modules/pedidos-produccion/pedidos/entities/piso-torta.entity';
import { OrdenDeProduccion } from '../src/modules/pedidos-produccion/produccion/entities/orden-de-produccion.entity';
import { TipoPedido } from '../src/modules/pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';
import {
  MedioPago,
  NombreMedioPago,
} from '../src/modules/punto-venta/pagos/entities/medio-pago.entity';
import {
  EstadoPago,
  Pago,
  TipoPago,
} from '../src/modules/punto-venta/pagos/entities/pago.entity';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const CORREO_A = 'agenda.a.e2e@sweetvg.test';
const CORREO_B = 'agenda.b.e2e@sweetvg.test';
const CORREO_EMPLEADO = 'agenda.empleado.e2e@sweetvg.test';
const CORREO_ADMIN = 'agenda.admin.e2e@sweetvg.test';
const CLAVE = 'Clave2026';
/** Un apellido que no usa nadie más en la base: así las búsquedas solo encuentran lo de esta prueba. */
const APELLIDO = 'Agendaprueba';
const HORA = 3_600_000;

/** Un almacenamiento en memoria: firma solo los archivos que existen. */
class AlmacenamientoDePrueba {
  archivos = new Set<string>(['pedidos/referencia-1.png']);
  urlFirmada(ruta: string): Promise<string> {
    if (!this.archivos.has(ruta)) return Promise.reject(new Error('no existe'));
    return Promise.resolve(`https://almacenamiento.example/${ruta}?firmado`);
  }
}

interface DatosDePedido {
  clienteId: string;
  estado: NombreEstadoPedido;
  /** El retiro, en 2031 para no mezclarse con otros pedidos de la base. */
  retiro: string;
  tipo?: TipoPedido;
  canal?: CanalOrigenPedido;
  montoTotal?: number;
  pagos?: { monto: number; tipo: TipoPago; estado?: EstadoPago }[];
  acreditada?: Date | null;
}

describe('Pedidos para el personal del negocio (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenA: string;
  let tokenEmpleado: string;
  let tokenAdmin: string;
  let clienteA: { id: string; usuarioId: string };
  let clienteB: { id: string; usuarioId: string };
  let admin: { id: string; usuarioId: string };

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const correos = [CORREO_A, CORREO_B, CORREO_EMPLEADO, CORREO_ADMIN]
    .map((c) => `'${c}'`)
    .join(', ');
  const personas = `SELECT "id" FROM "persona" WHERE "email" IN (${correos})`;

  async function limpiarPedidos() {
    const pedidos = `SELECT "id" FROM "pedido" WHERE "clienteId" IN (${personas})`;
    await dataSource.query(
      `DELETE FROM "pago" WHERE "pedidoId" IN (${pedidos})`,
    );
    await dataSource.query(
      `DELETE FROM "cambio_estado_pedido" WHERE "pedidoId" IN (${pedidos})`,
    );
    await dataSource.query(
      `DELETE FROM "pedido" WHERE "clienteId" IN (${personas})`,
    );
  }

  async function limpiarTodo() {
    await limpiarPedidos();
    await dataSource.query(
      `DELETE FROM "usuario" WHERE "personaId" IN (${personas})`,
    );
    await dataSource.query(
      `DELETE FROM "empleado" WHERE "id" IN (${personas})`,
    );
    await dataSource.query(`DELETE FROM "cliente" WHERE "id" IN (${personas})`);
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
    const usuario = await dataSource.getRepository(Usuario).save({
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
    const ruta = rolNombre === 'Cliente' ? 'tienda' : 'panel';
    const { body } = await http()
      .post(`/api/auth/${ruta}/login`)
      .send({ email, contrasena: CLAVE })
      .expect(200);
    return {
      id: persona.id,
      usuarioId: usuario.id,
      token: body.token as string,
    };
  }

  const estado = (nombre: NombreEstadoPedido) =>
    dataSource.getRepository(EstadoPedido).findOneByOrFail({ nombre });

  async function crearPedido(datos: DatosDePedido): Promise<Pedido> {
    const montoTotal = datos.montoTotal ?? 40000;
    const pedido = await dataSource.getRepository(Pedido).save({
      fechaPedido: new Date(),
      fechaEntregaComprometida: new Date(datos.retiro),
      canalOrigen: datos.canal ?? CanalOrigenPedido.Online,
      tipoPedido: datos.tipo ?? TipoPedido.Torta,
      cubierta: 'Crema',
      tematica: 'Dinosaurios',
      dedicatoria: 'Feliz cumple',
      notasProduccion: null,
      imagenesReferencia: [],
      montoTotal,
      porcentajeSena: 50,
      // El plazo que el pedido guarda al crearse (los valores por defecto).
      plazoCancelacionHoras: {
        Torta: 24,
        MesaDulce: 96,
        TortaConMesaDulce: 168,
      }[datos.tipo ?? TipoPedido.Torta],
      montoSena: montoTotal / 2,
      fechaLimiteSena: null,
      fechaAcreditacionSena: datos.acreditada ?? null,
      notaParaCliente: null,
      motivoCancelacion: null,
      cliente: { id: datos.clienteId },
      estado: await estado(datos.estado),
    });
    const medio = await dataSource
      .getRepository(MedioPago)
      .findOneByOrFail({ nombre: NombreMedioPago.BilleteraVirtual });
    for (const pago of datos.pagos ?? []) {
      await dataSource.getRepository(Pago).save({
        monto: pago.monto,
        fechaHora: new Date(),
        tipo: pago.tipo,
        estado: pago.estado ?? EstadoPago.Completado,
        comprobante: null,
        idOperacionExterno: null,
        montoRecibido: null,
        medioPago: medio,
        pedido: { id: pedido.id },
      });
    }
    return pedido;
  }

  const buscar = (consulta: Record<string, string>, token = tokenEmpleado) =>
    http().get('/api/pedidos').query(consulta).set(como(token));

  const agenda = (
    consulta: Record<string, string> = {},
    token = tokenEmpleado,
  ) =>
    http()
      .get('/api/pedidos/agenda')
      // Solo 2031: los pedidos de esta prueba, no los que haya en la base.
      .query({ desde: '2031-01-01', hasta: '2031-12-31', ...consulta })
      .set(como(token));

  const almacenamiento = new AlmacenamientoDePrueba();

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AlmacenamientoService)
      .useValue(almacenamiento)
      .compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    dataSource = app.get(DataSource);

    await configuracionSeed.ejecutar(dataSource);
    await catalogoSeed.ejecutar(dataSource);
    await estadosPedidoSeed.ejecutar(dataSource);
    await mediosPagoSeed.ejecutar(dataSource);

    await limpiarTodo();
    const a = await crearCuenta(CORREO_A, 'Rocio', 'Cliente', '3751 40-1234');
    tokenA = a.token;
    clienteA = a;
    clienteB = await crearCuenta(CORREO_B, 'Bruno', 'Cliente', '3764 999888');
    tokenEmpleado = (await crearCuenta(CORREO_EMPLEADO, 'Ema', 'Empleado'))
      .token;
    const administrador = await crearCuenta(
      CORREO_ADMIN,
      'Vane',
      'Administrador',
    );
    tokenAdmin = administrador.token;
    admin = administrador;
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  beforeEach(() => limpiarPedidos());

  describe('permisos', () => {
    it('sin sesión no se puede consultar nada', async () => {
      await http().get('/api/pedidos').expect(401);
      await http().get('/api/pedidos/agenda').expect(401);
      await http().get(`/api/pedidos/${randomUUID()}`).expect(401);
    });

    it('un cliente no puede ver los pedidos del negocio', async () => {
      await buscar({}, tokenA).expect(403);
      await agenda({}, tokenA).expect(403);
      await http()
        .get(`/api/pedidos/${randomUUID()}`)
        .set(como(tokenA))
        .expect(403);
    });

    it('el Administrador también puede consultar', async () => {
      await buscar({}, tokenAdmin).expect(200);
      await agenda({}, tokenAdmin).expect(200);
    });
  });

  describe('Buscar Pedido', () => {
    it('por número de pedido, también escrito como "N° 21" o "#21"; el que coincide va primero', async () => {
      const pedido = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-03-10T15:00:00.000Z',
      });

      for (const busqueda of [
        String(pedido.numeroPedido),
        `N° ${pedido.numeroPedido}`,
        `#${pedido.numeroPedido}`,
      ]) {
        const { body } = await buscar({ busqueda }).expect(200);
        expect(body.items[0]).toMatchObject({
          id: pedido.id,
          numero: pedido.numeroPedido,
          cliente: `Rocio ${APELLIDO}`,
          telefono: '3751 40-1234',
          tipoPedido: 'Torta',
          tipoPedidoEtiqueta: 'Torta personalizada',
          canal: 'Online',
          canalEtiqueta: 'Tienda online',
          estado: 'Senado',
          estadoEtiqueta: 'Señado',
          montoTotal: 40000,
        });
      }
    });

    it('se ordena por fecha de retiro (por defecto) o por fecha de compra, lo más reciente primero', async () => {
      const compradoAntes = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-05-10T15:00:00.000Z',
      });
      const compradoDespues = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-04-10T15:00:00.000Z',
      });
      await dataSource.query(
        `UPDATE "pedido" SET "fechaPedido" = $2 WHERE "id" = $1`,
        [compradoAntes.id, '2026-01-05T12:00:00Z'],
      );
      await dataSource.query(
        `UPDATE "pedido" SET "fechaPedido" = $2 WHERE "id" = $1`,
        [compradoDespues.id, '2026-02-05T12:00:00Z'],
      );
      const ids = (body: { items: { id: string }[] }) =>
        body.items.map((p) => p.id);

      const porRetiro = await buscar({ busqueda: 'agendaprueba' }).expect(200);
      expect(ids(porRetiro.body)).toEqual([
        compradoAntes.id,
        compradoDespues.id,
      ]);

      const porCompra = await buscar({
        busqueda: 'agendaprueba',
        orden: 'compra',
      }).expect(200);
      expect(ids(porCompra.body)).toEqual([
        compradoDespues.id,
        compradoAntes.id,
      ]);
      expect(porCompra.body.items[0].fechaPedido).toBe(
        '2026-02-05T12:00:00.000Z',
      );

      const compraMasAntigua = await buscar({
        busqueda: 'agendaprueba',
        orden: 'compra',
        sentido: 'antiguo',
      }).expect(200);
      expect(ids(compraMasAntigua.body)).toEqual([
        compradoAntes.id,
        compradoDespues.id,
      ]);

      const invalido = await buscar({ orden: 'precio' }).expect(400);
      expect(invalido.body.errores.orden).toHaveLength(1);
    });

    it('por nombre o apellido del cliente, sin importar mayúsculas, con activos e históricos', async () => {
      const activo = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.EnProduccion,
        retiro: '2031-03-10T15:00:00.000Z',
      });
      const entregado = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Entregado,
        retiro: '2031-02-10T15:00:00.000Z',
      });
      const deOtro = await crearPedido({
        clienteId: clienteB.id,
        estado: NombreEstadoPedido.Cancelado,
        retiro: '2031-01-10T15:00:00.000Z',
      });

      const porApellido = await buscar({ busqueda: 'agendaprueba' }).expect(
        200,
      );
      expect(porApellido.body.total).toBe(3);
      // Del retiro más reciente al más viejo.
      expect(porApellido.body.items.map((p: { id: string }) => p.id)).toEqual([
        activo.id,
        entregado.id,
        deOtro.id,
      ]);

      const porNombreCompleto = await buscar({
        busqueda: `rocio ${APELLIDO}`,
      }).expect(200);
      expect(
        porNombreCompleto.body.items.map((p: { id: string }) => p.id),
      ).toEqual([activo.id, entregado.id]);
    });

    it('por teléfono, con o sin espacios ni guiones', async () => {
      const pedido = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-03-10T15:00:00.000Z',
      });
      await crearPedido({
        clienteId: clienteB.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-03-11T15:00:00.000Z',
      });

      for (const busqueda of ['3751401234', '3751 40-1234', '401234']) {
        // Solo 2031, para no traer pedidos de otros clientes de la base con un teléfono parecido.
        const { body } = await buscar({
          busqueda,
          desde: '2031-01-01',
          hasta: '2031-12-31',
        }).expect(200);
        expect(body.items.map((p: { id: string }) => p.id)).toEqual([
          pedido.id,
        ]);
      }
    });

    it('filtra por estado y por rango de fechas de retiro, con ambos días incluidos', async () => {
      const cancelado = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Cancelado,
        retiro: '2031-05-01T12:00:00.000Z',
      });
      // 31/05 a las 23:30 en Argentina: el 1/6 en UTC, pero el retiro es el 31.
      const ultimoDia = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-06-01T02:30:00.000Z',
      });
      await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-06-02T15:00:00.000Z',
      });

      const porEstado = await buscar({
        busqueda: APELLIDO,
        estado: 'Cancelado',
      }).expect(200);
      expect(porEstado.body.items.map((p: { id: string }) => p.id)).toEqual([
        cancelado.id,
      ]);

      const porFechas = await buscar({
        busqueda: APELLIDO,
        desde: '2031-05-01',
        hasta: '2031-05-31',
      }).expect(200);
      expect(porFechas.body.items.map((p: { id: string }) => p.id)).toEqual([
        ultimoDia.id,
        cancelado.id,
      ]);
    });

    it('pagina los resultados', async () => {
      for (const dia of ['10', '11', '12']) {
        await crearPedido({
          clienteId: clienteA.id,
          estado: NombreEstadoPedido.Senado,
          retiro: `2031-03-${dia}T15:00:00.000Z`,
        });
      }

      const { body } = await buscar({
        busqueda: APELLIDO,
        limite: '2',
        pagina: '2',
      }).expect(200);

      expect(body).toMatchObject({ total: 3, pagina: 2, limite: 2 });
      expect(body.items).toHaveLength(1);
    });

    it('sin coincidencias devuelve una lista vacía', async () => {
      const { body } = await buscar({ busqueda: 'Nadiellamadoasi' }).expect(
        200,
      );

      expect(body).toMatchObject({ items: [], total: 0 });
    });

    it('rechaza un rango de fechas al revés y un estado que no existe, indicando el campo', async () => {
      const alReves = await buscar({
        desde: '2031-05-10',
        hasta: '2031-05-01',
        // El formato es válido (400 sería un dato mal escrito): es una regla del servidor.
      }).expect(422);
      expect(alReves.body.errores.hasta[0]).toContain('no puede ser anterior');

      const estadoInvalido = await buscar({ estado: 'Inventado' }).expect(400);
      expect(estadoInvalido.body.errores.estado).toBeDefined();

      const fechaInvalida = await buscar({ desde: 'mañana' }).expect(400);
      expect(fechaInvalida.body.errores.desde).toBeDefined();
    });
  });

  describe('Agenda de Pedidos', () => {
    it('muestra solo los señados, en producción y listos para retirar, del retiro más próximo al más lejano', async () => {
      const listo = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.ListoParaEntrega,
        retiro: '2031-04-01T15:00:00.000Z',
        pagos: [
          { monto: 20000, tipo: TipoPago.Sena },
          { monto: 20000, tipo: TipoPago.Saldo },
        ],
      });
      const senado = await crearPedido({
        clienteId: clienteB.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-03-01T15:00:00.000Z',
        tipo: TipoPedido.MesaDulce,
        pagos: [{ monto: 20000, tipo: TipoPago.Sena }],
      });
      const enProduccion = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.EnProduccion,
        retiro: '2031-03-15T15:00:00.000Z',
        pagos: [{ monto: 20000, tipo: TipoPago.Sena }],
      });
      for (const fuera of [
        NombreEstadoPedido.PendienteDeSena,
        NombreEstadoPedido.Entregado,
        NombreEstadoPedido.Cancelado,
      ]) {
        await crearPedido({
          clienteId: clienteA.id,
          estado: fuera,
          retiro: '2031-03-05T15:00:00.000Z',
        });
      }

      const { body } = await agenda().expect(200);

      expect(body.map((p: { id: string }) => p.id)).toEqual([
        senado.id,
        enProduccion.id,
        listo.id,
      ]);
      expect(body[0]).toMatchObject({
        numero: senado.numeroPedido,
        cliente: `Bruno ${APELLIDO}`,
        telefono: '3764 999888',
        tipoPedido: 'MesaDulce',
        estado: 'Senado',
        estadoEtiqueta: 'Señado',
        estadoPago: 'SenaPagada',
        estadoPagoEtiqueta: 'Seña pagada',
        saldoPendiente: 20000,
      });
      expect(body[2]).toMatchObject({
        estado: 'ListoParaEntrega',
        estadoEtiqueta: 'Listo para retirar',
        estadoPago: 'PagadoCompleto',
        saldoPendiente: 0,
      });
    });

    it('un pago que todavía espera confirmación no cuenta como pagado', async () => {
      await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-03-01T15:00:00.000Z',
        pagos: [
          { monto: 20000, tipo: TipoPago.Sena },
          {
            monto: 20000,
            tipo: TipoPago.Saldo,
            estado: EstadoPago.PendienteConfirmacion,
          },
        ],
      });

      const { body } = await agenda().expect(200);

      expect(body[0]).toMatchObject({
        estadoPago: 'SenaPagada',
        saldoPendiente: 20000,
      });
    });

    it('filtra por estado, por tipo y por fechas', async () => {
      const torta = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-03-01T15:00:00.000Z',
      });
      const mesa = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.EnProduccion,
        retiro: '2031-08-01T15:00:00.000Z',
        tipo: TipoPedido.MesaDulce,
      });

      const porEstado = await agenda({ estado: 'EnProduccion' }).expect(200);
      expect(porEstado.body.map((p: { id: string }) => p.id)).toEqual([
        mesa.id,
      ]);
      const porTipo = await agenda({ tipo: 'Torta' }).expect(200);
      expect(porTipo.body.map((p: { id: string }) => p.id)).toEqual([torta.id]);
      const porFechas = await agenda({
        desde: '2031-07-01',
        hasta: '2031-08-31',
      }).expect(200);
      expect(porFechas.body.map((p: { id: string }) => p.id)).toEqual([
        mesa.id,
      ]);
    });

    it('no acepta filtrar por un estado que la agenda no muestra', async () => {
      const { body } = await agenda({ estado: 'Cancelado' }).expect(400);

      expect(body.errores.estado[0]).toContain('señados');
    });

    it('sin pedidos activos devuelve una lista vacía', async () => {
      const { body } = await agenda().expect(200);

      expect(body).toEqual([]);
    });
  });

  describe('Consultar Detalle de Pedido', () => {
    async function crearPedidoCompleto() {
      const acreditada = new Date(Date.now() - 2 * HORA);
      const pedido = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-03-10T15:00:00.000Z',
        tipo: TipoPedido.TortaConMesaDulce,
        montoTotal: 100000,
        acreditada,
        pagos: [{ monto: 50000, tipo: TipoPago.Sena }],
      });
      await dataSource.getRepository(Pedido).update(pedido.id, {
        imagenesReferencia: [
          'pedidos/referencia-1.png',
          'pedidos/ya-no-existe.png',
        ],
        notasProduccion: 'Sin nueces',
      });
      await dataSource.getRepository(PisoTorta).save([
        {
          numeroPiso: 2,
          forma: 'Otra',
          formaPersonalizada: 'Castillo',
          pesoKg: 1,
          sabor: 'Vainilla',
          saborPersonalizado: null,
          relleno: 'Otro',
          rellenoPersonalizado: 'Mousse de maracuyá',
          pedido: { id: pedido.id },
        },
        {
          numeroPiso: 1,
          forma: 'Redonda',
          formaPersonalizada: null,
          pesoKg: 2.5,
          sabor: 'Chocolate',
          saborPersonalizado: null,
          relleno: 'DulceDeLeche',
          rellenoPersonalizado: null,
          pedido: { id: pedido.id },
        },
      ]);
      const producto = await dataSource.getRepository(Producto).findOneOrFail({
        where: { vendeEnMesaDulce: true },
        relations: { modalidades: true },
      });
      await dataSource.getRepository(DetallePedido).save({
        cantidad: 12,
        precioUnitario: 500,
        producto: { id: producto.id },
        modalidad: { id: producto.modalidades[0].id },
        pedido: { id: pedido.id },
      });
      await dataSource.getRepository(EstimacionCostoTorta).save({
        costoDiseno: 3000,
        descripcionInsumosEspeciales: 'Flores de azúcar',
        montoInsumosEspeciales: 2000,
        horasManoObra: 2.5,
        valorHoraAplicado: 4000,
        fechaHora: new Date(),
        pedido: { id: pedido.id },
        usuario: { id: admin.usuarioId },
      });
      await dataSource.getRepository(OrdenDeProduccion).save({
        fechaCreacion: acreditada,
        fechaInicioSugerida: '2031-03-07',
        tiempoEstimadoDias: 2,
        ajusteManual: 1,
        pedido: { id: pedido.id },
      });
      await dataSource.getRepository(CambioEstadoPedido).save([
        {
          fechaHora: new Date(Date.now() - 5 * HORA),
          estado: await estado(NombreEstadoPedido.PendienteDeSena),
          usuario: { id: admin.usuarioId },
          pedido: { id: pedido.id },
        },
        {
          fechaHora: acreditada,
          estado: await estado(NombreEstadoPedido.Senado),
          usuario: null,
          pedido: { id: pedido.id },
        },
      ]);
      return { pedido, producto };
    }

    const detalle = (id: string, token = tokenEmpleado) =>
      http().get(`/api/pedidos/${id}`).set(como(token));

    it('muestra todos los bloques del pedido, con lo calculado por el servidor', async () => {
      const { pedido, producto } = await crearPedidoCompleto();

      const { body } = await detalle(pedido.id).expect(200);

      expect(body).toMatchObject({
        id: pedido.id,
        numero: pedido.numeroPedido,
        estado: 'Senado',
        estadoEtiqueta: 'Señado',
        cliente: {
          nombre: 'Rocio',
          apellido: APELLIDO,
          telefono: '3751 40-1234',
          email: CORREO_A,
        },
        comercial: {
          tipoPedido: 'TortaConMesaDulce',
          tipoPedidoEtiqueta: 'Torta con mesa dulce',
          canal: 'Online',
          montoTotal: 100000,
          montoSena: 50000,
          montoAbonado: 50000,
          saldoPendiente: 50000,
          estadoPago: 'SenaPagada',
        },
        diseno: {
          tematica: 'Dinosaurios',
          dedicatoria: 'Feliz cumple',
          // La imagen que no se pudo firmar se omite en vez de romper el detalle.
          imagenes: [
            {
              ruta: 'pedidos/referencia-1.png',
              url: 'https://almacenamiento.example/pedidos/referencia-1.png?firmado',
            },
          ],
        },
      });

      // Pisos en orden, con lo personalizado en lugar de "Otra"/"Otro".
      expect(body.torta).toMatchObject({
        cubierta: 'Crema',
        pesoTotalKg: 3.5,
        porcionesTotales: 35,
        pisos: [
          {
            numeroPiso: 1,
            forma: 'Redonda',
            pesoKg: 2.5,
            porciones: 25,
            sabor: 'Chocolate',
          },
          {
            numeroPiso: 2,
            forma: 'Castillo',
            relleno: 'Mousse de maracuyá',
          },
        ],
        estimacion: {
          costoDiseno: 3000,
          descripcionInsumosEspeciales: 'Flores de azúcar',
          montoInsumosEspeciales: 2000,
          horasManoObra: 2.5,
          valorHoraAplicado: 4000,
          manoObra: 10000,
          subtotal: 15000,
        },
      });
      expect(body.mesaDulce).toEqual({
        items: [
          {
            nombre: producto.nombre,
            cantidad: 12,
            precioUnitario: 500,
            subtotal: 6000,
          },
        ],
        subtotal: 6000,
      });
    });

    it('el bloque de control trae el historial con quién hizo cada cambio, los pagos, la orden y el plazo para cancelar', async () => {
      const { pedido } = await crearPedidoCompleto();

      const { body } = await detalle(pedido.id).expect(200);

      expect(body.control).toMatchObject({
        fechaRetiro: '2031-03-10T15:00:00.000Z',
        fechaLimiteSena: null,
        cancelacionVigente: true,
        notasProduccion: 'Sin nueces',
        ordenDeProduccion: {
          fechaInicioSugerida: '2031-03-07',
          // El tiempo estimado más el ajuste manual.
          tiempoEstimadoDias: 3,
          estado: 'Pendiente',
        },
        historial: [
          {
            estado: 'PendienteDeSena',
            estadoEtiqueta: 'Pendiente de seña',
            estadoAnteriorEtiqueta: null,
            usuario: `Vane ${APELLIDO}`,
          },
          {
            estado: 'Senado',
            estadoAnteriorEtiqueta: 'Pendiente de seña',
            // Lo hizo el sistema al acreditarse la seña.
            usuario: null,
          },
        ],
        pagos: [
          {
            tipoEtiqueta: 'Seña',
            medioPago: 'Billetera virtual',
            monto: 50000,
            estadoEtiqueta: 'Acreditado',
          },
        ],
      });
      // Torta con mesa dulce: 7 días desde la acreditación.
      const acreditada = new Date(body.control.fechaAcreditacionSena).getTime();
      expect(new Date(body.control.fechaLimiteCancelacion).getTime()).toBe(
        acreditada + 7 * 24 * HORA,
      );
    });

    it('un pedido solo de mesa dulce no tiene bloque de torta, y uno solo de torta no tiene mesa dulce', async () => {
      const mesa = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.EnProduccion,
        retiro: '2031-03-10T15:00:00.000Z',
        tipo: TipoPedido.MesaDulce,
      });
      const torta = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Entregado,
        retiro: '2031-03-10T15:00:00.000Z',
        canal: CanalOrigenPedido.Presencial,
      });

      const deMesa = await detalle(mesa.id).expect(200);
      expect(deMesa.body.torta).toBeNull();
      expect(deMesa.body.mesaDulce).toEqual({ items: [], subtotal: 0 });
      expect(deMesa.body.control.cancelacionVigente).toBe(false);

      const deTorta = await detalle(torta.id).expect(200);
      expect(deTorta.body.mesaDulce).toBeNull();
      expect(deTorta.body.torta.estimacion).toBeNull();
      expect(deTorta.body.comercial).toMatchObject({
        canal: 'Presencial',
        canalEtiqueta: 'En el local',
        estadoPago: 'SinPagos',
      });
    });

    it('un pedido señado fuera de plazo ya no se puede cancelar', async () => {
      const pedido = await crearPedido({
        clienteId: clienteA.id,
        estado: NombreEstadoPedido.Senado,
        retiro: '2031-03-10T15:00:00.000Z',
        acreditada: new Date(Date.now() - 25 * HORA),
      });

      const { body } = await detalle(pedido.id).expect(200);

      expect(body.control.cancelacionVigente).toBe(false);
    });

    it('un pedido que no existe da 404, y un identificador mal formado, 400', async () => {
      const { body } = await detalle(randomUUID()).expect(404);
      expect(body.erroresGenerales).toEqual(['No encontramos ese pedido.']);

      await detalle('no-es-un-id').expect(400);
    });
  });
});
