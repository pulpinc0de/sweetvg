import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { agregarStockDePrueba } from './stock-de-prueba';
import { VencimientosService } from '../src/modules/inventario-catalogo/insumos/vencimientos.service';
import { fechaLocalISO } from '../src/common/utils/fechas';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { catalogoSeed } from '../src/database/seeds/catalogo.seed';
import { configuracionSeed } from '../src/database/seeds/configuracion.seed';
import { estadosPedidoSeed } from '../src/database/seeds/estados-pedido.seed';
import { mediosPagoSeed } from '../src/database/seeds/medios-pago.seed';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import {
  EstadoPedido,
  NombreEstadoPedido,
} from '../src/modules/pedidos-produccion/pedidos/entities/estado-pedido.entity';
import {
  CanalOrigenPedido,
  Pedido,
} from '../src/modules/pedidos-produccion/pedidos/entities/pedido.entity';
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

/** Un apellido que no usa nadie más en la base: todo lo de esta prueba lo lleva. */
const APELLIDO = 'Presencialprueba';
const CLAVE = 'Clave2026';
const CORREO_EMPLEADO = 'presencial.empleado.e2e@sweetvg.test';
const VALOR_HORA = 4000;
const HORA = 3_600_000;

const PISO = {
  forma: 'Redonda',
  pesoKg: 2,
  sabor: 'Chocolate',
  relleno: 'DulceDeLeche',
};

describe('Pedido presencial y cobros en el local (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenEmpleado: string;
  let usuarioEmpleadoId: string;
  let precioCrema: number;
  let productoMesa: { productoId: string; precioUnidad: number };
  let retiroTorta: { fecha: string; hora: string };
  let anterior: {
    costoManoObraHora: number;
    limitePedidosPorCliente: number;
    montoFijoCubiertaCrema: number;
    horasManoObraPorKiloCrema: number;
  };

  let quitarStockDePrueba: () => Promise<void> = () => Promise.resolve();
  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarPedidos() {
    const pedidos = `SELECT "id" FROM "pedido" WHERE "clienteId" IN (${personas})`;
    for (const tabla of [
      'pago',
      'cambio_estado_pedido',
      'orden_de_produccion',
      'estimacion_costo_torta',
      'piso_torta',
      'detalle_pedido',
    ]) {
      await dataSource.query(
        `DELETE FROM "${tabla}" WHERE "pedidoId" IN (${pedidos})`,
      );
    }
    await dataSource.query(
      `DELETE FROM "pedido" WHERE "clienteId" IN (${personas})`,
    );
  }

  async function limpiarTodo() {
    await limpiarPedidos();
    await dataSource.query(
      `DELETE FROM "sesion" WHERE "usuarioId" IN (SELECT "id" FROM "usuario" WHERE "personaId" IN (${personas}))`,
    );
    await dataSource.query(
      `DELETE FROM "usuario" WHERE "personaId" IN (${personas})`,
    );
    await dataSource.query(
      `DELETE FROM "empleado" WHERE "id" IN (${personas})`,
    );
    await dataSource.query(`DELETE FROM "cliente" WHERE "id" IN (${personas})`);
    await dataSource.query(`DELETE FROM "persona" WHERE "id" IN (${personas})`);
  }

  async function crearCliente(nombre: string, telefono: string | null) {
    const persona = await dataSource
      .getRepository(Persona)
      .save({ nombre, apellido: APELLIDO, telefono, email: null });
    await dataSource.getRepository(Cliente).save({
      id: persona.id,
      estado: 'Activo',
      fechaRegistro: '2026-01-01',
      canalAlta: 'Presencial',
    });
    return persona.id;
  }

  /** Un pedido online cargado directamente, con su seña por pagar o ya pagada. */
  async function crearPedidoOnline(
    clienteId: string,
    estado: NombreEstadoPedido,
    pagos: { monto: number; tipo: TipoPago; estado?: EstadoPago }[] = [],
  ) {
    const pedido = await dataSource.getRepository(Pedido).save({
      fechaPedido: new Date(),
      fechaEntregaComprometida: new Date('2031-06-10T15:00:00Z'),
      canalOrigen: CanalOrigenPedido.Online,
      tipoPedido: TipoPedido.Torta,
      cubierta: 'Crema',
      tematica: null,
      dedicatoria: null,
      notasProduccion: null,
      imagenesReferencia: [],
      montoTotal: 40000,
      porcentajeSena: 50,
      // El plazo que el pedido guarda al crearse (el valor por defecto).
      plazoCancelacionHoras: 24,
      montoSena: 20000,
      fechaLimiteSena:
        estado === NombreEstadoPedido.PendienteDeSena
          ? new Date(Date.now() + 24 * HORA)
          : null,
      fechaAcreditacionSena:
        estado === NombreEstadoPedido.PendienteDeSena ? null : new Date(),
      notaParaCliente: null,
      motivoCancelacion: null,
      cliente: { id: clienteId },
      estado: await dataSource
        .getRepository(EstadoPedido)
        .findOneByOrFail({ nombre: estado }),
    });
    const medio = await dataSource
      .getRepository(MedioPago)
      .findOneByOrFail({ nombre: NombreMedioPago.BilleteraVirtual });
    for (const pago of pagos) {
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
    return pedido.id;
  }

  const presupuesto = (datos: Record<string, unknown>) =>
    http()
      .post('/api/pedidos-presenciales/presupuesto')
      .set(como(tokenEmpleado))
      .send(datos);

  const tortaBase = {
    tipoPedido: 'Torta',
    cubierta: 'Crema',
    pisos: [PISO],
  };
  /** 2 kg de crema: peso × kilo + monto fijo (1000) + 2 kg × 1 hora por kilo × valor de la hora. */
  const totalTortaBase = () => 2 * precioCrema + 1000 + 2 * VALOR_HORA;

  const registrar = (datos: Record<string, unknown>) =>
    http()
      .post('/api/pedidos-presenciales')
      .set(como(tokenEmpleado))
      .send(datos);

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

    await configuracionSeed.ejecutar(dataSource);
    await catalogoSeed.ejecutar(dataSource);
    // Los pedidos reservan insumos: stock propio de la prueba, sin depender del de la base.
    quitarStockDePrueba = await agregarStockDePrueba(dataSource);
    await estadosPedidoSeed.ejecutar(dataSource);
    await mediosPagoSeed.ejecutar(dataSource);
    // Los parámetros los carga el Administrador: se fijan para las pruebas y se devuelven al terminar.
    anterior = (
      await dataSource.query(
        `SELECT "costoManoObraHora", "limitePedidosPorCliente", "montoFijoCubiertaCrema", "horasManoObraPorKiloCrema" FROM "configuracion_sistema"`,
      )
    )[0];
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "costoManoObraHora" = $1, "limitePedidosPorCliente" = 1, "montoFijoCubiertaCrema" = 1000, "horasManoObraPorKiloCrema" = 1`,
      [VALOR_HORA],
    );

    await limpiarTodo();
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: 'Empleado' });
    const persona = await dataSource.getRepository(Persona).save({
      nombre: 'Ema',
      apellido: APELLIDO,
      telefono: null,
      email: CORREO_EMPLEADO,
    });
    const usuario = await dataSource.getRepository(Usuario).save({
      persona,
      rol,
      contrasena: await hashearContrasena(CLAVE),
      activo: true,
    });
    usuarioEmpleadoId = usuario.id;
    await dataSource
      .getRepository(Empleado)
      .save({ id: persona.id, fechaAlta: '2026-01-01', primerLogin: false });
    tokenEmpleado = (
      await http()
        .post('/api/auth/panel/login')
        .send({ email: CORREO_EMPLEADO, contrasena: CLAVE })
        .expect(200)
    ).body.token as string;

    const { body: opciones } = await http()
      .get('/api/pedidos-presenciales/opciones')
      .set(como(tokenEmpleado))
      .expect(200);
    precioCrema = opciones.cubiertas.find(
      (c: { valor: string }) => c.valor === 'Crema',
    ).precioPorKilo;
    productoMesa = opciones.mesaDulce[0];

    const { body: horarios } = await http()
      .get('/api/pedidos-presenciales/horarios-retiro')
      .query({ tipo: 'Torta' })
      .set(como(tokenEmpleado))
      .expect(200);
    const dia = horarios.dias.find(
      (d: { horas: string[] }) => d.horas.length > 0,
    );
    retiroTorta = { fecha: dia.fecha, hora: dia.horas[0] };
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await quitarStockDePrueba();
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "costoManoObraHora" = $1, "limitePedidosPorCliente" = $2, "montoFijoCubiertaCrema" = $3, "horasManoObraPorKiloCrema" = $4`,
      [
        anterior.costoManoObraHora,
        anterior.limitePedidosPorCliente,
        anterior.montoFijoCubiertaCrema,
        anterior.horasManoObraPorKiloCrema,
      ],
    );
    await app.close();
  });

  beforeEach(() => limpiarPedidos());

  it('sin sesión no se puede', async () => {
    await http().get('/api/pedidos-presenciales/opciones').expect(401);
  });

  describe('presupuesto', () => {
    it('calcula la torta con la tarifa de la cubierta (monto fijo y horas por kilo), la seña y el saldo', async () => {
      const { body } = await presupuesto(tortaBase).expect(200);
      const total = totalTortaBase();
      expect(body).toMatchObject({
        precioBaseTorta: 2 * precioCrema,
        agregadosTorta: {
          montoFijoCubierta: 1000,
          horasManoObra: 2,
          manoObra: 2 * VALOR_HORA,
        },
        totalTorta: total,
        manoObra: 2 * VALOR_HORA,
        subtotalEstimacion: 1000 + 2 * VALOR_HORA,
        total,
        sena: total / 2,
        saldo: total / 2,
      });
    });

    it('suma la mesa dulce', async () => {
      const { body } = await presupuesto({
        tipoPedido: 'MesaDulce',
        items: [{ productoId: productoMesa.productoId, cantidad: 12 }],
      }).expect(200);
      expect(body.total).toBe(productoMesa.precioUnidad * 12);
    });

    it('la mesa dulce va de a 6 unidades', async () => {
      const { body } = await presupuesto({
        tipoPedido: 'MesaDulce',
        items: [{ productoId: productoMesa.productoId, cantidad: 8 }],
      }).expect(400);
      expect(body.errores['items.0.cantidad']).toBeDefined();
    });
  });

  describe('registrar', () => {
    const pedidoValido = (clienteId: string, extra: object = {}) => ({
      ...tortaBase,
      clienteId,
      ...retiroTorta,
      tematica: 'Dinosaurios',
      dedicatoria: 'Feliz cumple',
      montoSenaInformado: totalTortaBase() / 2,
      cobro: {
        medioPago: 'Efectivo',
        montoRecibido: totalTortaBase() / 2 + 500,
      },
      ...extra,
    });

    it('guarda el pedido señado con la seña cobrada, el vuelto y su orden de producción', async () => {
      const clienteId = await crearCliente('Rocío', '3758000001');

      const { body } = await registrar(pedidoValido(clienteId)).expect(201);
      expect(body.cobro).toMatchObject({
        medioPago: 'Efectivo',
        monto: totalTortaBase() / 2,
        montoRecibido: totalTortaBase() / 2 + 500,
        vuelto: 500,
      });

      const pedido = await dataSource.getRepository(Pedido).findOneOrFail({
        where: { id: body.pedidoId as string },
        relations: {
          estado: true,
          pisos: true,
          estimacion: true,
          cambios: { usuario: true, estado: true },
        },
      });
      expect(pedido.estado.nombre).toBe(NombreEstadoPedido.Senado);
      expect(pedido.canalOrigen).toBe(CanalOrigenPedido.Presencial);
      expect(pedido.fechaAcreditacionSena).not.toBeNull();
      expect(pedido.imagenesReferencia).toEqual([]);
      expect(pedido.pisos).toHaveLength(1);
      // El desglose lo calcula el sistema con la tarifa vigente.
      expect(pedido.estimacion).toMatchObject({
        precioKiloCubiertaAplicado: precioCrema,
        montoFijoCubiertaAplicado: 1000,
        horasManoObraPorKiloAplicadas: 1,
        horasManoObra: 2,
        valorHoraAplicado: VALOR_HORA,
        costoDiseno: null,
      });
      expect(pedido.cambios.map((c) => c.estado.nombre)).toEqual([
        NombreEstadoPedido.Senado,
      ]);
      expect(pedido.cambios[0].usuario?.id).toBe(usuarioEmpleadoId);

      const pagos = await dataSource.getRepository(Pago).find({
        where: { pedido: { id: pedido.id } },
        relations: { medioPago: true },
      });
      expect(pagos).toHaveLength(1);
      expect(pagos[0]).toMatchObject({
        tipo: TipoPago.Sena,
        estado: EstadoPago.Completado,
        montoRecibido: totalTortaBase() / 2 + 500,
      });
      expect(pagos[0].medioPago.nombre).toBe('Efectivo');
      expect(
        await dataSource
          .getRepository(OrdenDeProduccion)
          .countBy({ pedido: { id: pedido.id } }),
      ).toBe(1);
      // Un pedido señado cuenta como compra del cliente.
      expect(
        (
          await dataSource
            .getRepository(Cliente)
            .findOneByOrFail({ id: clienteId })
        ).fechaUltimaCompra,
      ).toBe(fechaLocalISO());
    });

    it('respeta el límite de pedidos activos por cliente', async () => {
      const clienteId = await crearCliente('Rocío', '3758000002');
      await registrar(pedidoValido(clienteId)).expect(201);

      const { body } = await registrar(pedidoValido(clienteId)).expect(409);
      expect(body.erroresGenerales[0]).toMatch(/el límite es de 1/);
    });

    it('si el precio cambió no guarda nada', async () => {
      const clienteId = await crearCliente('Rocío', '3758000003');
      await registrar(
        pedidoValido(clienteId, { montoSenaInformado: 1 }),
      ).expect(409);
      expect(
        await dataSource
          .getRepository(Pedido)
          .countBy({ cliente: { id: clienteId } }),
      ).toBe(0);
    });

    it('en efectivo, el dinero recibido tiene que alcanzar', async () => {
      const clienteId = await crearCliente('Rocío', '3758000004');
      const { body } = await registrar(
        pedidoValido(clienteId, {
          cobro: { medioPago: 'Efectivo', montoRecibido: 10 },
        }),
      ).expect(422);
      expect(body.errores['cobro.montoRecibido']).toEqual([
        'El dinero recibido no alcanza para cubrir el monto a cobrar.',
      ]);
    });

    it('por transferencia no pide el monto recibido', async () => {
      const clienteId = await crearCliente('Rocío', '3758000005');
      const { body } = await registrar(
        pedidoValido(clienteId, {
          cobro: { medioPago: 'Transferencia', comprobante: 'Op 123' },
        }),
      ).expect(201);
      expect(body.cobro).toMatchObject({
        medioPago: 'Transferencia',
        montoRecibido: null,
        vuelto: 0,
        comprobante: 'Op 123',
      });
    });

    it('no toma pedidos de un cliente sin teléfono', async () => {
      const clienteId = await crearCliente('Sin', null);
      const { body } = await registrar(pedidoValido(clienteId)).expect(409);
      expect(body.erroresGenerales[0]).toMatch(/no tiene teléfono/);
    });

    it('exige la anticipación mínima', async () => {
      const clienteId = await crearCliente('Rocío', '3758000006');
      const { body } = await registrar(
        pedidoValido(clienteId, { fecha: '2020-01-01' }),
      ).expect(422);
      expect(body.errores.fecha).toBeDefined();
    });

    it('el pedido guarda el plazo de cancelación vigente: cambiarlo después no lo altera', async () => {
      const clienteId = await crearCliente('Rocío', '3758000007');
      const [{ plazoCancelacionTortaHoras: anterior }] = await dataSource.query(
        `SELECT "plazoCancelacionTortaHoras" FROM "configuracion_sistema"`,
      );
      let pedidoId: string;
      try {
        await dataSource.query(
          `UPDATE "configuracion_sistema" SET "plazoCancelacionTortaHoras" = 36`,
        );
        const { body } = await registrar(pedidoValido(clienteId)).expect(201);
        pedidoId = body.pedidoId as string;
      } finally {
        await dataSource.query(
          `UPDATE "configuracion_sistema" SET "plazoCancelacionTortaHoras" = $1`,
          [anterior],
        );
      }

      // Con el parámetro ya restablecido, el pedido conserva sus 36 horas.
      const { body } = await http()
        .get(`/api/pedidos/${pedidoId}`)
        .set(como(tokenEmpleado))
        .expect(200);
      const acreditada = new Date(body.control.fechaAcreditacionSena).getTime();
      expect(new Date(body.control.fechaLimiteCancelacion).getTime()).toBe(
        acreditada + 36 * 3_600_000,
      );
    });
  });

  describe('cobro en el local', () => {
    const consultar = (id: string) =>
      http().get(`/api/pedidos/${id}/cobro`).set(como(tokenEmpleado));
    const cobrar = (id: string, datos: Record<string, unknown>) =>
      http()
        .post(`/api/pedidos/${id}/cobro`)
        .set(como(tokenEmpleado))
        .send(datos);

    it('la seña de un pedido online se cobra en el local y después el saldo', async () => {
      const clienteId = await crearCliente('Olga', '3758000010');
      const id = await crearPedidoOnline(
        clienteId,
        NombreEstadoPedido.PendienteDeSena,
      );

      const { body: antes } = await consultar(id).expect(200);
      expect(antes.cobro).toMatchObject({ tipo: 'Sena', monto: 20000 });

      const { body: recibo } = await cobrar(id, {
        medioPago: 'Efectivo',
        montoRecibido: 20000,
        montoACobrar: 20000,
      }).expect(201);
      expect(recibo).toMatchObject({
        tipo: 'Sena',
        vuelto: 0,
        saldoPendiente: 20000,
        estadoPedido: 'Señado',
      });
      expect(
        await dataSource
          .getRepository(OrdenDeProduccion)
          .countBy({ pedido: { id } }),
      ).toBe(1);

      expect(
        (
          await dataSource
            .getRepository(Cliente)
            .findOneByOrFail({ id: clienteId })
        ).fechaUltimaCompra,
      ).toBe(fechaLocalISO());

      const { body: despues } = await consultar(id).expect(200);
      expect(despues.cobro).toMatchObject({ tipo: 'Saldo', monto: 20000 });

      const { body: saldo } = await cobrar(id, {
        medioPago: 'Transferencia',
        montoACobrar: 20000,
      }).expect(201);
      expect(saldo).toMatchObject({ tipo: 'Saldo', saldoPendiente: 0 });

      const { body: final } = await consultar(id).expect(200);
      expect(final.cobro).toBeNull();
      expect(final.motivoSinCobro).toBe(
        'El pedido ya está pagado por completo.',
      );
    });

    it('no cobra si el monto informado no es el del saldo', async () => {
      const clienteId = await crearCliente('Olga', '3758000011');
      const id = await crearPedidoOnline(clienteId, NombreEstadoPedido.Senado, [
        { monto: 20000, tipo: TipoPago.Sena },
      ]);
      const { body } = await cobrar(id, {
        medioPago: 'Transferencia',
        montoACobrar: 25000,
      }).expect(409);
      expect(body.erroresGenerales).toEqual([
        'El monto ingresado supera el saldo pendiente del pedido.',
      ]);
    });

    it('no cobra la seña si hay un pago online esperando confirmación', async () => {
      const clienteId = await crearCliente('Olga', '3758000012');
      const id = await crearPedidoOnline(
        clienteId,
        NombreEstadoPedido.PendienteDeSena,
        [
          {
            monto: 20000,
            tipo: TipoPago.Sena,
            estado: EstadoPago.PendienteConfirmacion,
          },
        ],
      );
      const { body } = await cobrar(id, {
        medioPago: 'Efectivo',
        montoRecibido: 20000,
        montoACobrar: 20000,
      }).expect(409);
      expect(body.erroresGenerales[0]).toMatch(/billetera virtual en curso/);
    });
  });
  describe('reserva de insumos', () => {
    /**
     * Un insumo, un sabor y un relleno propios de la prueba: el pedido solo usa este insumo, así
     * consumirlo no toca el stock real de la base. Cada kilo de torta lleva 100 g por el sabor y
     * 100 g por el relleno: un piso de 2 kg necesita 0,4 kg.
     */
    const INSUMO = `Insumo ${APELLIDO}`;
    const SABOR = `Sabor ${APELLIDO}`;
    const RELLENO = `Relleno ${APELLIDO}`;
    let insumoId: string;
    const ayer = fechaLocalISO(new Date(Date.now() - 86_400_000));
    const manana = fechaLocalISO(new Date(Date.now() + 86_400_000));

    const pisoDePrueba = (pesoKg = 2) => ({
      ...PISO,
      pesoKg,
      sabor: SABOR,
      relleno: RELLENO,
    });
    const nuevoLote = async (cantidad: number, vence: string) =>
      (
        await dataSource.query(
          `INSERT INTO "lote_insumo" ("fechaIngreso", "fechaVencimiento", "cantidadInicial", "cantidadRestante", "precioUnitarioCompra", "estado", "insumoId")
           VALUES ('2000-01-01T00:00:00Z', $2, $1, $1, 100, 'Vigente', $3) RETURNING "id"`,
          [cantidad, vence, insumoId],
        )
      )[0].id as string;
    const lotes = () =>
      dataSource.query(
        `SELECT "id", "cantidadRestante", "estado", "fechaVencimiento" FROM "lote_insumo" WHERE "insumoId" = $1 ORDER BY "fechaVencimiento"`,
        [insumoId],
      );
    const detalle = async (id: string) =>
      (
        await http()
          .get(`/api/pedidos/${id}`)
          .set(como(tokenEmpleado))
          .expect(200)
      ).body;
    const delInsumo = (cuerpo: {
      insumos: { insumos: { insumo: string }[] } | null;
    }) => cuerpo.insumos?.insumos.find((i) => i.insumo === INSUMO);
    /**
     * Toma un pedido con el precio que calcula el servidor (la seña informada tiene que coincidir).
     * Por defecto, una torta de un piso de 2 kg.
     */
    const tomarPedido = async (
      telefono: string,
      esperado: number,
      pesosKg = [2],
    ) => {
      const clienteId = await crearCliente('Rocío', telefono);
      const datos = { ...tortaBase, pisos: pesosKg.map(pisoDePrueba) };
      const { body: precio } = await presupuesto(datos).expect(200);
      return registrar({
        ...datos,
        clienteId,
        ...retiroTorta,
        montoSenaInformado: precio.sena,
        cobro: { medioPago: 'Efectivo', montoRecibido: precio.sena },
      }).expect(esperado);
    };

    beforeAll(async () => {
      const [kg] = await dataSource.query(
        `SELECT "id" FROM "unidad_medida" WHERE "sigla" = 'kg'`,
      );
      const [g] = await dataSource.query(
        `SELECT "id" FROM "unidad_medida" WHERE "sigla" = 'g'`,
      );
      [{ id: insumoId }] = await dataSource.query(
        `INSERT INTO "insumo" ("nombre", "esPerecedero", "activo", "unidadMedidaId") VALUES ($1, true, true, $2) RETURNING "id"`,
        [INSUMO, kg.id],
      );
      for (const [tipo, nombre] of [
        ['Sabor', SABOR],
        ['Relleno', RELLENO],
      ]) {
        const [opcion] = await dataSource.query(
          `INSERT INTO "opcion_torta" ("nombre", "tipo", "activo") VALUES ($1, $2, true) RETURNING "id"`,
          [nombre, tipo],
        );
        const [receta] = await dataSource.query(
          `INSERT INTO "receta" ("nombre", "opcionTortaId") VALUES ($1, $2) RETURNING "id"`,
          [nombre, opcion.id],
        );
        const [escala] = await dataSource.query(
          `INSERT INTO "escala_receta" ("unidadesRinde", "tiempoElaboracionHoras", "esReferencia", "recetaId") VALUES (1, 0, true, $1) RETURNING "id"`,
          [receta.id],
        );
        await dataSource.query(
          `INSERT INTO "detalle_receta" ("cantidadRequerida", "escalaId", "insumoId", "unidadMedidaId") VALUES (100, $1, $2, $3)`,
          [escala.id, insumoId, g.id],
        );
      }
    });

    afterAll(async () => {
      await limpiarPedidos();
      const lotesDelInsumo = `SELECT "id" FROM "lote_insumo" WHERE "insumoId" = '${insumoId}'`;
      await dataSource.query(
        `DELETE FROM "reserva_insumo" WHERE "loteId" IN (${lotesDelInsumo})`,
      );
      await dataSource.query(
        `DELETE FROM "movimiento_insumo" WHERE "loteId" IN (${lotesDelInsumo})`,
      );
      await dataSource.query(
        `DELETE FROM "lote_insumo" WHERE "insumoId" = $1`,
        [insumoId],
      );
      // Borrar las opciones borra sus recetas en cascada.
      await dataSource.query(
        `DELETE FROM "opcion_torta" WHERE "nombre" IN ($1, $2)`,
        [SABOR, RELLENO],
      );
      await dataSource.query(`DELETE FROM "insumo" WHERE "id" = $1`, [
        insumoId,
      ]);
    });

    // La suite borra los pedidos antes de cada prueba: cada una arranca con un solo lote de 1 kg
    // del insumo de prueba, que vence mucho después del retiro.
    beforeEach(async () => {
      const lotesDelInsumo = `SELECT "id" FROM "lote_insumo" WHERE "insumoId" = '${insumoId}'`;
      await dataSource.query(
        `DELETE FROM "reserva_insumo" WHERE "loteId" IN (${lotesDelInsumo})`,
      );
      await dataSource.query(
        `DELETE FROM "movimiento_insumo" WHERE "loteId" IN (${lotesDelInsumo})`,
      );
      await dataSource.query(
        `DELETE FROM "lote_insumo" WHERE "insumoId" = $1`,
        [insumoId],
      );
      await nuevoLote(1, '2099-12-31');
    });

    it('al tomar el pedido reserva sus insumos, y lo reservado no se puede usar en una salida manual', async () => {
      const { body } = await tomarPedido('3758100001', 201);

      const pedido = await detalle(body.pedidoId);
      expect(delInsumo(pedido)).toMatchObject({
        unidad: 'kg',
        necesario: 0.4,
        reservado: 0.4,
        faltante: 0,
        venceAntesDelRetiro: false,
      });
      expect(pedido.insumos.avisos).toEqual([]);

      const salida = await http()
        .post(`/api/insumos/${insumoId}/movimientos`)
        .set(como(tokenEmpleado))
        .send({
          tipoMovimiento: 'AjusteDesperdicio',
          cantidad: 0.7,
          motivo: 'Se cayó',
        })
        .expect(422);
      expect(salida.body.errores.cantidad[0]).toMatch(
        /hay 0\.6 kg disponibles \(0\.4 kg están reservados para pedidos\)/,
      );
    });

    it('si no alcanzan los insumos, el pedido no se toma y se dice qué falta', async () => {
      // Dos pisos de 5 kg (el máximo por piso): 10 kg necesitan 2 kg del insumo.
      const { body } = await tomarPedido('3758100002', 409, [5, 5]);

      expect(body.erroresGenerales[0]).toBe(
        `No hay insumos suficientes para tomar este pedido. Faltan: 1 kg de ${INSUMO}.`,
      );
    });

    it('si el lote reservado vence, queda faltando, se avisa, y se completa cuando entra un lote', async () => {
      const { body } = await tomarPedido('3758100003', 201);
      const [lote] = await lotes();
      await dataSource.query(
        `UPDATE "lote_insumo" SET "fechaVencimiento" = $2 WHERE "id" = $1`,
        [lote.id, ayer],
      );
      await app.get(VencimientosService).marcarLotesVencidos();

      expect(delInsumo(await detalle(body.pedidoId))).toMatchObject({
        reservado: 0,
        faltante: 0.4,
      });
      const avisos = await http()
        .get('/api/pedidos/avisos-de-insumos')
        .set(como(tokenEmpleado))
        .expect(200);
      expect(avisos.body).toContainEqual(
        expect.objectContaining({
          pedidoId: body.pedidoId,
          avisos: [
            `Faltan 0.4 kg de ${INSUMO}: se reservan cuando entre un lote.`,
          ],
        }),
      );

      await http()
        .post(`/api/insumos/${insumoId}/lotes`)
        .set(como(tokenEmpleado))
        .send({
          cantidad: 2,
          precioUnitario: 100,
          fechaVencimiento: '2099-12-31',
        })
        .expect(201);

      const pedido = await detalle(body.pedidoId);
      expect(delInsumo(pedido)).toMatchObject({ reservado: 0.4, faltante: 0 });
      expect(pedido.insumos.avisos).toEqual([]);
    });

    it('si el único lote vence antes del retiro, lo reserva igual y avisa; al cancelar lo libera', async () => {
      const [lote] = await lotes();
      await dataSource.query(
        `UPDATE "lote_insumo" SET "fechaVencimiento" = $2 WHERE "id" = $1`,
        [lote.id, manana],
      );

      const { body } = await tomarPedido('3758100004', 201);

      const pedido = await detalle(body.pedidoId);
      expect(delInsumo(pedido)).toMatchObject({
        reservado: 0.4,
        venceAntesDelRetiro: true,
      });
      expect(pedido.insumos.avisos).toEqual([
        `Parte de ${INSUMO} reservado vence antes del día de retiro.`,
      ]);

      await http()
        .post(`/api/pedidos/${body.pedidoId}/cancelar`)
        .set(como(tokenEmpleado))
        .send({ motivo: 'Lo pidió el cliente', estadoVisto: 'Senado' })
        .expect(200);
      const [{ activas }] = await dataSource.query(
        `SELECT count(*)::int AS activas FROM "reserva_insumo" WHERE "pedidoId" = $1 AND "estado" = 'Activa'`,
        [body.pedidoId],
      );
      expect(activas).toBe(0);
    });

    it('al entrar en producción descuenta lo reservado del lote', async () => {
      const { body } = await tomarPedido('3758100005', 201);

      await http()
        .post(`/api/pedidos/${body.pedidoId}/avanzar`)
        .set(como(tokenEmpleado))
        .send({ estadoVisto: 'Senado' })
        .expect(200);

      const pedido = await detalle(body.pedidoId);
      expect(delInsumo(pedido)).toMatchObject({ reservado: 0, consumido: 0.4 });
      const [lote] = await lotes();
      expect(Number(lote.cantidadRestante)).toBe(0.6);
      const movimientos = await dataSource.query(
        `SELECT m."motivo" FROM "movimiento_insumo" m JOIN "lote_insumo" l ON l."id" = m."loteId"
         WHERE l."insumoId" = $1 AND m."tipoMovimiento" = 'EgresoConsumo'`,
        [insumoId],
      );
      expect(movimientos).toEqual([{ motivo: `Pedido N° ${pedido.numero}` }]);
    });
  });
});
