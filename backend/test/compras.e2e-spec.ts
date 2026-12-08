import { createHmac, randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { ErrorDeNegocio } from '../src/common/errores/excepciones';
import { hashearContrasena } from '../src/common/utils/contrasena';
import type { Configuracion } from '../src/config/configuracion';
import { configuracionSeed } from '../src/database/seeds/configuracion.seed';
import { mediosPagoSeed } from '../src/database/seeds/medios-pago.seed';
import {
  CorreoService,
  type MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import {
  MercadoPagoService,
  type CobroCreado,
  type DatosDeCobro,
  type OrdenExterna,
} from '../src/integraciones/mercadopago/mercadopago.service';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import { CategoriaProducto } from '../src/modules/inventario-catalogo/productos/entities/categoria-producto.entity';
import { ModalidadProducto } from '../src/modules/inventario-catalogo/productos/entities/modalidad-producto.entity';
import {
  Producto,
  TipoProducto,
} from '../src/modules/inventario-catalogo/productos/entities/producto.entity';
import { ComprasService } from '../src/modules/tienda-online/compras/compras.service';
import { StockVidriera } from '../src/modules/inventario-catalogo/stock-vidriera/entities/stock-vidriera.entity';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const PREFIJO = 'Prueba E2E Compra';
const CORREO_A = 'compra.a.e2e@sweetvg.test';
const CORREO_B = 'compra.b.e2e@sweetvg.test';
const CORREO_EMPLEADO = 'compra.empleado.e2e@sweetvg.test';
const CLAVE = 'Clave2026';
const SECRETO = 'secreto-de-prueba-del-webhook';

/**
 * MercadoPago simulado: no sale a internet, pero conserva la verificación de firma real
 * (que es lo que impide que cualquiera confirme un pago).
 */
class MercadoPagoDePrueba extends MercadoPagoService {
  cobros: DatosDeCobro[] = [];
  /** Lo que MercadoPago "contestaría" al consultar una orden, por su id. */
  ordenes = new Map<string, OrdenExterna>();
  canceladas: string[] = [];
  /** La orden más reciente que se creó. */
  ultimaOrden = '';
  caido = false;

  constructor() {
    super({
      get: () => ({
        mercadoPago: { accessToken: 'token', webhookSecret: SECRETO },
      }),
    } as unknown as ConfigService<{ app: Configuracion }, true>);
  }

  override crearCobro(datos: DatosDeCobro): Promise<CobroCreado> {
    if (this.caido) {
      return Promise.reject(
        new ErrorDeNegocio(
          'No pudimos comunicarnos con MercadoPago. Intentá de nuevo en unos minutos.',
          503,
          'SERVICIO_NO_DISPONIBLE',
        ),
      );
    }
    this.cobros.push(datos);
    // Los identificadores van en minúsculas: así se firman las notificaciones.
    this.ultimaOrden = `ord-${datos.referenciaExterna}-${this.cobros.length}`;
    return Promise.resolve({
      idOrden: this.ultimaOrden,
      urlPago: `https://mercadopago.example/checkout?order_id=${this.ultimaOrden}`,
    });
  }

  override obtenerOrden(id: string): Promise<OrdenExterna> {
    const orden = this.ordenes.get(id);
    if (!orden) return Promise.reject(new Error(`orden ${id} desconocida`));
    return Promise.resolve(orden);
  }

  override cancelarOrden(id: string): Promise<void> {
    this.canceladas.push(id);
    // Como MercadoPago: una orden abierta que se cancela deja de poder pagarse.
    const orden = this.ordenes.get(id);
    if (orden?.estado === 'pendiente') {
      this.ordenes.set(id, { ...orden, estado: 'rechazado' });
    }
    return Promise.resolve();
  }
}

describe('Compra online (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let mercadoPago: MercadoPagoDePrueba;
  let correos: MensajeCorreo[] = [];
  let correoFalla = false;
  let producto: Producto;
  let porcion: ModalidadProducto;
  let entera: ModalidadProducto;
  let tokenA: string;
  let tokenB: string;
  let tokenEmpleado: string;
  let clienteAId: string;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function limpiarCompras() {
    const personas = `SELECT "id" FROM "persona" WHERE "email" IN ('${CORREO_A}', '${CORREO_B}', '${CORREO_EMPLEADO}')`;
    const ventas = `SELECT "id" FROM "venta" WHERE "clienteId" IN (${personas})`;
    await dataSource.query(`DELETE FROM "pago" WHERE "ventaId" IN (${ventas})`);
    await dataSource.query(
      `DELETE FROM "detalle_venta" WHERE "ventaId" IN (${ventas})`,
    );
    await dataSource.query(
      `DELETE FROM "venta" WHERE "clienteId" IN (${personas})`,
    );
    await dataSource.query(
      `DELETE FROM "carrito_online" WHERE "clienteId" IN (${personas})`,
    );
  }

  async function limpiarTodo() {
    await limpiarCompras();
    const personas = `SELECT "id" FROM "persona" WHERE "email" IN ('${CORREO_A}', '${CORREO_B}', '${CORREO_EMPLEADO}')`;
    const productos = `SELECT "id" FROM "producto" WHERE "nombre" LIKE '${PREFIJO}%'`;
    await dataSource.query(
      `DELETE FROM "usuario" WHERE "personaId" IN (${personas})`,
    );
    await dataSource.query(
      `DELETE FROM "empleado" WHERE "id" IN (${personas})`,
    );
    await dataSource.query(`DELETE FROM "cliente" WHERE "id" IN (${personas})`);
    await dataSource.query(`DELETE FROM "persona" WHERE "id" IN (${personas})`);
    await dataSource.query(
      `DELETE FROM "stock_vidriera" WHERE "productoId" IN (${productos})`,
    );
    await dataSource.query(
      `DELETE FROM "modalidad_producto" WHERE "productoId" IN (${productos})`,
    );
    await dataSource.query(
      `DELETE FROM "producto" WHERE "nombre" LIKE '${PREFIJO}%'`,
    );
    await dataSource.query(
      `DELETE FROM "categoria_producto" WHERE "nombre" LIKE '${PREFIJO}%'`,
    );
  }

  async function crearCliente(email: string, nombre: string) {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: 'Cliente' });
    const persona = await dataSource
      .getRepository(Persona)
      .save({ nombre, apellido: 'Compra', telefono: null, email });
    await dataSource.getRepository(Usuario).save({
      persona,
      rol,
      contrasena: await hashearContrasena(CLAVE),
      activo: true,
    });
    await dataSource.getRepository(Cliente).save({
      id: persona.id,
      estado: 'Activo',
      fechaRegistro: '2026-01-01',
      canalAlta: 'Online',
    });
    const { body } = await http()
      .post('/api/auth/tienda/login')
      .send({ email, contrasena: CLAVE })
      .expect(200);
    return { id: persona.id, token: body.token as string };
  }

  /** Un empleado del local, que es quien entrega las compras en el mostrador. */
  async function crearEmpleado() {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: 'Empleado' });
    const persona = await dataSource.getRepository(Persona).save({
      nombre: 'Eli',
      apellido: 'Mostrador',
      telefono: null,
      email: CORREO_EMPLEADO,
    });
    await dataSource.getRepository(Usuario).save({
      persona,
      rol,
      contrasena: await hashearContrasena(CLAVE),
      activo: true,
    });
    await dataSource
      .getRepository(Empleado)
      .save({ id: persona.id, fechaAlta: '2026-01-01', primerLogin: false });
    const { body } = await http()
      .post('/api/auth/panel/login')
      .send({ email: CORREO_EMPLEADO, contrasena: CLAVE })
      .expect(200);
    return body.token as string;
  }

  const agregar = (token: string, modalidadId: string, cantidad: number) =>
    http()
      .post('/api/carrito/items')
      .set(como(token))
      .send({ modalidadId, cantidad })
      .expect(200);

  async function primerRetiro() {
    const { body } = await http()
      .get('/api/compras/horarios-retiro')
      .set(como(tokenA))
      .expect(200);
    // Hoy, después de cerrar, figura sin horas: se toma el primer día con lugar.
    const dia = body.dias.find((d: { horas: string[] }) => d.horas.length > 0);
    return {
      fecha: dia.fecha as string,
      hora: dia.horas[0] as string,
    };
  }

  const comprar = async (token = tokenA) =>
    http()
      .post('/api/compras')
      .set(como(token))
      .send(await primerRetiro());

  /** Una notificación de MercadoPago sobre una orden, firmada como lo hace MercadoPago. */
  function notificar(
    idOrden: string,
    { tipo = 'order', secreto = SECRETO, firmar = true } = {},
  ) {
    const ts = String(Date.now());
    const idPedido = randomUUID();
    const firma = createHmac('sha256', secreto)
      .update(`id:${idOrden};request-id:${idPedido};ts:${ts};`)
      .digest('hex');
    const pedido = http()
      .post('/api/pagos-online/webhook')
      .query({ 'data.id': idOrden, type: tipo })
      .set('x-request-id', idPedido)
      .send({ type: tipo, action: 'order.processed', data: { id: idOrden } });
    return firmar ? pedido.set('x-signature', `ts=${ts},v1=${firma}`) : pedido;
  }

  /** Inicia una compra de 2 porciones ($6.000) y devuelve sus datos. */
  async function compraPendiente() {
    await agregar(tokenA, porcion.id, 2);
    const { body, status } = await comprar();
    expect(status).toBe(200);
    const cobro = mercadoPago.cobros.at(-1) as DatosDeCobro;
    return {
      ventaId: body.ventaId as string,
      referencia: cobro.referenciaExterna,
      idOrden: mercadoPago.ultimaOrden,
      cobro,
    };
  }

  const stockActual = async () =>
    (
      await dataSource
        .getRepository(StockVidriera)
        .findOneByOrFail({ productoId: producto.id })
    ).cantidadDisponible;

  const verCompra = (ventaId: string, token = tokenA) =>
    http().get(`/api/compras/${ventaId}`).set(como(token));

  /** Lo que MercadoPago informaría de una orden pagada. */
  const pagada = (
    idOrden: string,
    referencia: string,
    montoPagado = 6000,
  ): OrdenExterna => ({
    id: idOrden,
    estado: 'aprobado',
    montoPagado,
    referenciaExterna: referencia,
  });

  const mercadoPagoInforma = (orden: OrdenExterna) =>
    mercadoPago.ordenes.set(orden.id, orden);

  beforeAll(async () => {
    mercadoPago = new MercadoPagoDePrueba();
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MercadoPagoService)
      .useValue(mercadoPago)
      // Sin salir a internet: los correos se guardan para revisarlos.
      .overrideProvider(CorreoService)
      .useValue({
        enviar: (mensaje: MensajeCorreo) => {
          if (correoFalla) return Promise.reject(new Error('sin servicio'));
          correos.push(mensaje);
          return Promise.resolve();
        },
      })
      .compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    dataSource = app.get(DataSource);

    // Datos iniciales del sistema que la compra necesita (no pisan lo existente).
    await configuracionSeed.ejecutar(dataSource);
    await mediosPagoSeed.ejecutar(dataSource);

    await limpiarTodo();
    const categoria = await dataSource
      .getRepository(CategoriaProducto)
      .save({ nombre: `${PREFIJO} Tortas`, descripcion: null });
    producto = await dataSource.getRepository(Producto).save({
      nombre: `${PREFIJO} Torta`,
      tipoProducto: TipoProducto.Elaborado,
      unidadBase: 'porción',
      vendeEnVidriera: true,
      categoria,
    });
    porcion = await dataSource.getRepository(ModalidadProducto).save({
      nombre: 'Porción',
      unidadesBase: 1,
      precioVenta: 3000,
      producto,
    });
    entera = await dataSource.getRepository(ModalidadProducto).save({
      nombre: 'Entera',
      unidadesBase: 8,
      precioVenta: 24000,
      producto,
    });
    await dataSource.getRepository(StockVidriera).save({
      cantidadDisponible: 20,
      fechaUltimaActualizacion: new Date(),
      productoId: producto.id,
    });

    const a = await crearCliente(CORREO_A, 'Ana');
    tokenA = a.token;
    clienteAId = a.id;
    tokenB = (await crearCliente(CORREO_B, 'Beto')).token;
    tokenEmpleado = await crearEmpleado();
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  beforeEach(async () => {
    await limpiarCompras();
    mercadoPago.cobros = [];
    mercadoPago.ordenes.clear();
    mercadoPago.canceladas = [];
    mercadoPago.caido = false;
    await dataSource
      .getRepository(StockVidriera)
      .update({ productoId: producto.id }, { cantidadDisponible: 20 });
    await dataSource
      .getRepository(ModalidadProducto)
      .update(porcion.id, { precioVenta: 3000 });
  });

  describe('horarios de retiro', () => {
    it('hace falta tener sesión', async () => {
      await http().get('/api/compras/horarios-retiro').expect(401);
    });

    it('ofrece días y horas dentro del horario de atención, nunca domingos', async () => {
      const { body } = await http()
        .get('/api/compras/horarios-retiro')
        .set(como(tokenA))
        .expect(200);

      expect(body.hoy).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(body.dias.length).toBeGreaterThan(0);
      for (const dia of body.dias) {
        expect(dia.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(new Date(`${dia.fecha}T12:00:00Z`).getUTCDay()).not.toBe(0);
        for (const hora of dia.horas) {
          // De 5 en 5 minutos.
          expect(hora).toMatch(/^([01]\d|2[0-3]):[0-5][05]$/);
          const [h] = hora.split(':').map(Number);
          // Mañana (8 a 12) o tarde (16 a 20); nunca el mediodía ni la noche.
          expect((h >= 8 && h < 12) || (h >= 16 && h < 20)).toBe(true);
        }
      }
    });
  });

  describe('iniciar la compra', () => {
    it('con el carrito vacío no deja avanzar', async () => {
      const { status, body } = await comprar();
      expect(status).toBe(409);
      expect(body.erroresGenerales[0]).toBe('Tu carrito está vacío.');
    });

    it('rechaza un día u hora fuera del horario, con el error junto al campo', async () => {
      await agregar(tokenA, porcion.id, 1);

      const hora = await http()
        .post('/api/compras')
        .set(como(tokenA))
        .send({ ...(await primerRetiro()), hora: '03:00' })
        .expect(422);
      expect(hora.body.errores.hora[0]).toMatch(/horario de atención/);

      const fecha = await http()
        .post('/api/compras')
        .set(como(tokenA))
        .send({ fecha: '2020-01-01', hora: '09:00' })
        .expect(422);
      expect(fecha.body.errores.fecha).toBeDefined();

      const formato = await http()
        .post('/api/compras')
        .set(como(tokenA))
        .send({ fecha: 'mañana', hora: 'temprano' })
        .expect(400);
      expect(formato.body.errores.fecha).toBeDefined();
      expect(formato.body.errores.hora).toBeDefined();
      expect(mercadoPago.cobros).toHaveLength(0);
    });

    it('crea la venta pendiente de pago, pide el cobro y no toca el stock todavía', async () => {
      const { ventaId, referencia, idOrden, cobro } = await compraPendiente();

      // Lo que se manda a la billetera virtual: los productos con su precio y el correo del cliente.
      expect(cobro.items).toEqual([
        {
          titulo: `${PREFIJO} Torta (Porción)`,
          cantidad: 2,
          precioUnitario: 3000,
        },
      ]);
      expect(cobro.emailComprador).toBe(CORREO_A);
      expect(cobro.urlRetorno).toMatch(new RegExp(`/compra/${ventaId}$`));

      const { body } = await verCompra(ventaId).expect(200);
      expect(body).toMatchObject({
        id: ventaId,
        estado: 'PendienteDePago',
        montoTotal: 6000,
        pago: { estado: 'PendienteConfirmacion', medio: 'Billetera virtual' },
      });
      expect(body.numeroVenta).toBeGreaterThan(0);
      expect(body.items).toEqual([
        {
          nombre: `${PREFIJO} Torta`,
          presentacion: 'Porción',
          cantidad: 2,
          precioUnitario: 3000,
          subtotal: 6000,
        },
      ]);
      expect(
        new Date(body.confirmacionPendienteHasta).getTime(),
      ).toBeGreaterThan(Date.now());
      expect(body.esperandoConfirmacion).toBe(true);
      expect(referencia).toMatch(/^[0-9a-f-]{36}$/);

      // La orden de MercadoPago queda anotada en el pago.
      const [pago] = await dataSource.query(
        `SELECT "idOperacionExterno" FROM "pago" WHERE "ventaId" = $1`,
        [ventaId],
      );
      expect(pago.idOperacionExterno).toBe(idOrden);
      // El stock se descuenta recién cuando se confirma el pago.
      expect(await stockActual()).toBe(20);
    });

    it('si cambió el precio, avisa, actualiza el carrito y deja pagar en el segundo intento', async () => {
      await agregar(tokenA, porcion.id, 2);
      await dataSource
        .getRepository(ModalidadProducto)
        .update(porcion.id, { precioVenta: 3500 });

      const rechazo = await comprar();
      expect(rechazo.status).toBe(409);
      expect(rechazo.body.erroresGenerales[0]).toMatch(
        /Cambió el precio de: .*Porción/,
      );
      expect(mercadoPago.cobros).toHaveLength(0);

      const carrito = await http()
        .get('/api/carrito')
        .set(como(tokenA))
        .expect(200);
      expect(carrito.body.items[0].precioUnitario).toBe(3500);
      expect(carrito.body.total).toBe(7000);

      expect((await comprar()).status).toBe(200);
      expect(mercadoPago.cobros[0].items[0].precioUnitario).toBe(3500);
    });

    it('si ya no hay stock suficiente al pagar, no deja avanzar', async () => {
      await agregar(tokenA, porcion.id, 5);
      await dataSource
        .getRepository(StockVidriera)
        .update({ productoId: producto.id }, { cantidadDisponible: 3 });

      const { status, body } = await comprar();

      expect(status).toBe(409);
      expect(body.erroresGenerales[0]).toMatch(/ya no tienen stock disponible/);
      expect(mercadoPago.cobros).toHaveLength(0);
    });

    it('si MercadoPago no responde, avisa; la compra queda pendiente y se puede reintentar', async () => {
      await agregar(tokenA, porcion.id, 2);
      mercadoPago.caido = true;

      const caida = await comprar();
      expect(caida.status).toBe(503);
      expect(caida.body.erroresGenerales[0]).toMatch(/MercadoPago/);

      mercadoPago.caido = false;
      const reintento = await comprar();
      expect(reintento.status).toBe(200);
      expect(reintento.body.urlPago).toMatch(
        /^https:\/\/mercadopago\.example\//,
      );
      // Sigue siendo una sola venta para el carrito.
      const ventas = await dataSource.query(
        `SELECT count(*)::int AS n FROM "venta" WHERE "clienteId" = $1`,
        [clienteAId],
      );
      expect(ventas[0].n).toBe(1);
    });
  });

  describe('confirmación del pago (webhook)', () => {
    it('sin firma o con una firma falsa se rechaza y no confirma nada', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma(pagada(idOrden, referencia));

      await notificar(idOrden, { firmar: false }).expect(401);
      await notificar(idOrden, { secreto: 'otra-clave' }).expect(401);

      const { body } = await verCompra(ventaId).expect(200);
      expect(body.estado).toBe('PendienteDePago');
      expect(await stockActual()).toBe(20);
    });

    it('una orden pagada confirma la compra: descuenta el stock y cierra el carrito', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma(pagada(idOrden, referencia));

      await notificar(idOrden).expect(200);

      const { body } = await verCompra(ventaId).expect(200);
      expect(body).toMatchObject({
        estado: 'PagadoPendienteDeRetiro',
        pago: { estado: 'Completado' },
        confirmacionPendienteHasta: null,
        esperandoConfirmacion: false,
      });
      expect(await stockActual()).toBe(18);

      // El carrito ya fue convertido en compra: el cliente empieza uno nuevo, vacío.
      const carrito = await http()
        .get('/api/carrito')
        .set(como(tokenA))
        .expect(200);
      expect(carrito.body).toEqual({ items: [], cantidadTotal: 0, total: 0 });

      const cliente = await dataSource
        .getRepository(Cliente)
        .findOneByOrFail({ id: clienteAId });
      expect(cliente.fechaUltimaCompra).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      const [pago] = await dataSource.query(
        `SELECT "idOperacionExterno", "comprobante" FROM "pago" WHERE "ventaId" = $1`,
        [ventaId],
      );
      expect(pago.idOperacionExterno).toBe(idOrden);
      expect(pago.comprobante).toContain(idOrden);
    });

    it('una notificación repetida no vuelve a descontar el stock ni a mandar el correo', async () => {
      correos = [];
      const { referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma(pagada(idOrden, referencia));

      await notificar(idOrden).expect(200);
      await notificar(idOrden).expect(200);

      expect(await stockActual()).toBe(18);
      expect(correos).toHaveLength(1);
    });

    it('al confirmar el pago, le avisa al cliente por correo con el detalle de su compra', async () => {
      correos = [];
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma(pagada(idOrden, referencia));

      await notificar(idOrden).expect(200);

      expect(correos).toHaveLength(1);
      expect(correos[0].para).toBe(CORREO_A);
      expect(correos[0].texto).toContain(PREFIJO);
      expect(correos[0].texto).toContain(`/compra/${ventaId}`);
    });

    it('si todavía no se pagó (o el monto no coincide), no manda ningún correo', async () => {
      correos = [];
      const { referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma(pagada(idOrden, referencia, 1));

      await notificar(idOrden).expect(200);

      expect(correos).toHaveLength(0);
    });

    it('si el correo falla, la compra queda confirmada igual', async () => {
      correoFalla = true;
      try {
        const { ventaId, referencia, idOrden } = await compraPendiente();
        mercadoPagoInforma(pagada(idOrden, referencia));

        await notificar(idOrden).expect(200);

        const { body } = await verCompra(ventaId).expect(200);
        expect(body.estado).toBe('PagadoPendienteDeRetiro');
      } finally {
        correoFalla = false;
      }
    });

    it('si el monto acreditado no es el esperado, no confirma la compra', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma(pagada(idOrden, referencia, 1));

      await notificar(idOrden).expect(200);

      const { body } = await verCompra(ventaId).expect(200);
      expect(body.estado).toBe('PendienteDePago');
      expect(body.pago.estado).toBe('PendienteConfirmacion');
      expect(await stockActual()).toBe(20);
    });

    it('una orden fallida deja la compra pendiente; al reintentar se cancela la orden anterior y se usa la misma venta', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma({
        id: idOrden,
        estado: 'rechazado',
        montoPagado: 0,
        referenciaExterna: referencia,
      });

      await notificar(idOrden).expect(200);

      const rechazada = await verCompra(ventaId).expect(200);
      expect(rechazada.body.estado).toBe('PendienteDePago');
      expect(rechazada.body.pago.estado).toBe('Rechazado');
      expect(await stockActual()).toBe(20);

      // El cliente vuelve a intentar: es la misma venta, con el pago otra vez pendiente y una orden nueva.
      const reintento = await comprar();
      expect(reintento.body.ventaId).toBe(ventaId);
      const ordenNueva = mercadoPago.ultimaOrden;
      expect(ordenNueva).not.toBe(idOrden);
      expect(mercadoPago.canceladas).toEqual([idOrden]);
      const reabierta = await verCompra(ventaId).expect(200);
      expect(reabierta.body.pago.estado).toBe('PendienteConfirmacion');

      mercadoPagoInforma(pagada(ordenNueva, referencia));
      await notificar(ordenNueva).expect(200);
      const confirmada = await verCompra(ventaId).expect(200);
      expect(confirmada.body.estado).toBe('PagadoPendienteDeRetiro');
    });

    it('el aviso tardío de una orden anterior (ya reemplazada) no confirma nada', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      await comprar(); // el cliente reintenta: la orden anterior queda reemplazada
      mercadoPagoInforma(pagada(idOrden, referencia));

      await notificar(idOrden).expect(200);

      const { body } = await verCompra(ventaId).expect(200);
      expect(body.estado).toBe('PendienteDePago');
      expect(await stockActual()).toBe(20);
    });

    it('si una orden marcada como fallida se termina pagando, la compra se confirma igual', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma({
        id: idOrden,
        estado: 'rechazado',
        montoPagado: 0,
        referenciaExterna: referencia,
      });
      await notificar(idOrden).expect(200);

      // El cliente reintenta dentro de la misma orden de MercadoPago y esta vez se aprueba.
      mercadoPagoInforma(pagada(idOrden, referencia));
      await notificar(idOrden).expect(200);

      const { body } = await verCompra(ventaId).expect(200);
      expect(body.estado).toBe('PagadoPendienteDeRetiro');
      expect(await stockActual()).toBe(18);
    });

    it('los eventos que no son de órdenes se reconocen y se ignoran', async () => {
      const { ventaId } = await compraPendiente();

      await notificar('999', { tipo: 'payment' }).expect(200);
      await notificar('999', { tipo: 'merchant_order' }).expect(200);

      const { body } = await verCompra(ventaId).expect(200);
      expect(body.estado).toBe('PendienteDePago');
    });

    it('una orden sin cobro en el sistema se ignora sin fallar', async () => {
      mercadoPagoInforma(pagada('ord-desconocida', randomUUID()));
      await notificar('ord-desconocida').expect(200);

      mercadoPagoInforma({
        id: 'ord-sin-referencia',
        estado: 'aprobado',
        montoPagado: 5,
        referenciaExterna: 'cualquiera',
      });
      await notificar('ord-sin-referencia').expect(200);
    });

    it('si la venta se paga sin stock (alguien compró en el mostrador), el pago igual se registra y el stock no queda negativo', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      await dataSource
        .getRepository(StockVidriera)
        .update({ productoId: producto.id }, { cantidadDisponible: 1 });
      mercadoPagoInforma(pagada(idOrden, referencia));

      await notificar(idOrden).expect(200);

      const { body } = await verCompra(ventaId).expect(200);
      expect(body.estado).toBe('PagadoPendienteDeRetiro');
      expect(await stockActual()).toBe(0);
    });
  });

  describe('verificar el pago a mano', () => {
    it('si la notificación no llegó, consulta la orden a MercadoPago y confirma la compra', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma(pagada(idOrden, referencia));

      const { body } = await http()
        .post(`/api/compras/${ventaId}/verificar-pago`)
        .set(como(tokenA))
        .expect(200);

      expect(body.estado).toBe('PagadoPendienteDeRetiro');
      expect(await stockActual()).toBe(18);
    });

    it('si todavía no hay pago, la compra sigue pendiente', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma({
        id: idOrden,
        estado: 'pendiente',
        montoPagado: 0,
        referenciaExterna: referencia,
      });

      const { body } = await http()
        .post(`/api/compras/${ventaId}/verificar-pago`)
        .set(como(tokenA))
        .expect(200);

      expect(body.estado).toBe('PendienteDePago');
    });
  });

  describe('cobros abandonados', () => {
    /** El cobro se inició hace `minutos`: así se simula que el cliente nunca terminó de pagar. */
    const envejecerCobro = (ventaId: string, minutos: number) =>
      dataSource.query(
        `UPDATE "pago" SET "fechaHora" = now() - make_interval(mins => $2) WHERE "ventaId" = $1`,
        [ventaId, minutos],
      );

    const cerrarAbandonadas = () =>
      app.get(ComprasService).cerrarComprasAbandonadas();

    const sinTerminar = (
      idOrden: string,
      referencia: string,
    ): OrdenExterna => ({
      id: idOrden,
      estado: 'pendiente',
      montoPagado: 0,
      referenciaExterna: referencia,
    });

    it('un cobro reciente no se toca: el cliente todavía puede estar pagando', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma(sinTerminar(idOrden, referencia));
      await envejecerCobro(ventaId, 5);

      await cerrarAbandonadas();

      const { body } = await verCompra(ventaId).expect(200);
      expect(body.pago.estado).toBe('PendienteConfirmacion');
      expect(mercadoPago.canceladas).not.toContain(idOrden);
    });

    it('un cobro abandonado se cierra: se cancela la orden y la compra queda pendiente, sin tocar el stock', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma(sinTerminar(idOrden, referencia));
      await envejecerCobro(ventaId, 30);

      await cerrarAbandonadas();

      expect(mercadoPago.canceladas).toContain(idOrden);
      const { body } = await verCompra(ventaId).expect(200);
      expect(body.pago.estado).toBe('Rechazado');
      expect(body.estado).toBe('PendienteDePago');
      expect(await stockActual()).toBe(20);
    });

    it('después de cerrarse, el cliente retoma la compra con el mismo carrito y la misma venta', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma(sinTerminar(idOrden, referencia));
      await envejecerCobro(ventaId, 30);
      await cerrarAbandonadas();

      const reintento = await comprar();

      expect(reintento.status).toBe(200);
      expect(reintento.body.ventaId).toBe(ventaId);
      const { body } = await verCompra(ventaId).expect(200);
      expect(body.pago.estado).toBe('PendienteConfirmacion');
    });

    it('si en realidad se había pagado y la notificación no llegó, confirma la compra en vez de cerrarla', async () => {
      const { ventaId, referencia, idOrden } = await compraPendiente();
      mercadoPagoInforma(pagada(idOrden, referencia));
      await envejecerCobro(ventaId, 30);

      await cerrarAbandonadas();

      const { body } = await verCompra(ventaId).expect(200);
      expect(body.estado).toBe('PagadoPendienteDeRetiro');
      expect(mercadoPago.canceladas).not.toContain(idOrden);
      expect(await stockActual()).toBe(18);
    });

    it('un cobro que nunca llegó a crear la orden también se cierra', async () => {
      const { ventaId } = await compraPendiente();
      await dataSource.query(
        `UPDATE "pago" SET "idOperacionExterno" = NULL WHERE "ventaId" = $1`,
        [ventaId],
      );
      await envejecerCobro(ventaId, 30);

      await cerrarAbandonadas();

      const { body } = await verCompra(ventaId).expect(200);
      expect(body.pago.estado).toBe('Rechazado');
    });
  });

  describe('retiro e historial de compras', () => {
    /** Una compra de 2 porciones que ya se pagó. */
    async function compraPagada() {
      const compra = await compraPendiente();
      mercadoPagoInforma(pagada(compra.idOrden, compra.referencia));
      await notificar(compra.idOrden).expect(200);
      return compra.ventaId;
    }

    const retirar = (ventaId: string, token = tokenEmpleado) =>
      http()
        .post(`/api/punto-venta/ventas/${ventaId}/retirar`)
        .set(como(token));

    const historial = (token = tokenA, orden?: string, sentido?: string) =>
      http()
        .get('/api/compras/historial')
        .query({ ...(orden ? { orden } : {}), ...(sentido ? { sentido } : {}) })
        .set(como(token));

    it('hace falta tener sesión', async () => {
      await http().get('/api/compras/historial').expect(401);
    });

    it('sin compras retiradas, el historial está vacío', async () => {
      const { body } = await historial().expect(200);
      expect(body).toEqual([]);
    });

    it('una compra pagada todavía no figura en el historial: falta que la retire', async () => {
      await compraPagada();

      const { body } = await historial().expect(200);
      expect(body).toEqual([]);
    });

    it('cuando el empleado la marca como retirada, aparece con su resumen y su total', async () => {
      const ventaId = await compraPagada();

      const retiro = await retirar(ventaId).expect(200);
      expect(retiro.body).toMatchObject({
        id: ventaId,
        estado: 'Retirada',
        canalOrigen: 'Online',
        retirable: false,
        anulable: false,
      });
      // Queda cuándo la retiró de verdad, distinto de la hora que había elegido.
      const retiradaEl = new Date(
        retiro.body.fechaHoraRetiroEfectivo,
      ).getTime();
      expect(Math.abs(Date.now() - retiradaEl)).toBeLessThan(60_000);

      const { body } = await historial().expect(200);
      expect(body).toHaveLength(1);
      expect(body[0]).toMatchObject({
        id: ventaId,
        tipo: 'Compra estándar',
        resumen: `2 × ${PREFIJO} Torta (Porción)`,
        montoTotal: 6000,
      });
      // El detalle es el mismo comprobante de siempre.
      expect(body[0].fechaHoraRetiroEfectivo).toBe(
        retiro.body.fechaHoraRetiroEfectivo,
      );
      const detalle = await verCompra(ventaId).expect(200);
      expect(detalle.body).toMatchObject({
        estado: 'Retirada',
        pago: { estado: 'Completado' },
        fechaHoraRetiroEfectivo: retiro.body.fechaHoraRetiroEfectivo,
      });
    });

    it('el historial se ordena por fecha de compra o por fecha de retiro, lo más reciente primero', async () => {
      const primera = await compraPagada();
      const segunda = await compraPagada();
      await retirar(primera).expect(200);
      await retirar(segunda).expect(200);
      // La primera se compró antes pero se retiró después.
      await dataSource.query(
        `UPDATE "venta" SET "fechaHora" = $2, "fechaHoraRetiro" = $3, "fechaHoraRetiroEfectivo" = $3 WHERE "id" = $1`,
        [primera, '2026-01-05T12:00:00Z', '2026-02-20T15:00:00Z'],
      );
      await dataSource.query(
        `UPDATE "venta" SET "fechaHora" = $2, "fechaHoraRetiro" = $3, "fechaHoraRetiroEfectivo" = $3 WHERE "id" = $1`,
        [segunda, '2026-01-10T12:00:00Z', '2026-01-12T15:00:00Z'],
      );
      const ids = (filas: { id: string }[]) => filas.map((f) => f.id);

      const porCompra = await historial().expect(200);
      expect(ids(porCompra.body)).toEqual([segunda, primera]);
      expect(porCompra.body[0].fechaHoraRetiro).toBe(
        '2026-01-12T15:00:00.000Z',
      );

      const porRetiro = await historial(tokenA, 'retiro').expect(200);
      expect(ids(porRetiro.body)).toEqual([primera, segunda]);

      const compraMasAntigua = await historial(
        tokenA,
        'compra',
        'antiguo',
      ).expect(200);
      expect(ids(compraMasAntigua.body)).toEqual([primera, segunda]);
    });

    it('cada cliente ve solo sus compras', async () => {
      const ventaId = await compraPagada();
      await retirar(ventaId).expect(200);

      const { body } = await historial(tokenB).expect(200);
      expect(body).toEqual([]);
    });

    it('un cliente no puede marcar una compra como retirada', async () => {
      const ventaId = await compraPagada();

      await retirar(ventaId, tokenA).expect(403);
    });

    it('no se puede marcar como retirada una compra que no se pagó', async () => {
      const { ventaId } = await compraPendiente();

      const { body } = await retirar(ventaId).expect(409);
      expect(body.erroresGenerales[0]).toMatch(/ya pagada/);
    });

    it('una compra que ya figura como retirada no se vuelve a retirar', async () => {
      const ventaId = await compraPagada();
      await retirar(ventaId).expect(200);

      await retirar(ventaId).expect(409);
    });

    it('una compra que no existe responde "no encontrada"', async () => {
      await retirar(randomUUID()).expect(404);
    });
  });

  describe('privacidad', () => {
    it('un cliente no puede ver ni verificar la compra de otro', async () => {
      const { ventaId } = await compraPendiente();

      await verCompra(ventaId, tokenB).expect(404);
      await http()
        .post(`/api/compras/${ventaId}/verificar-pago`)
        .set(como(tokenB))
        .expect(404);
      await http().get(`/api/compras/${ventaId}`).expect(401);
    });

    it('una compra que no existe responde "no encontrada"', async () => {
      const { body } = await verCompra(randomUUID()).expect(404);
      expect(body.erroresGenerales[0]).toBe('No encontramos esa compra.');
    });
  });

  it('una compra de varias presentaciones suma bien el total y los subtotales', async () => {
    await agregar(tokenA, porcion.id, 2);
    await agregar(tokenA, entera.id, 1);

    const { body } = await comprar();
    const cobro = mercadoPago.cobros.at(-1) as DatosDeCobro;
    const idOrden = mercadoPago.ultimaOrden;

    expect(cobro.items.map((i) => i.titulo).sort()).toEqual(
      [`${PREFIJO} Torta (Entera)`, `${PREFIJO} Torta (Porción)`].sort(),
    );
    const compra = await verCompra(body.ventaId).expect(200);
    expect(compra.body.montoTotal).toBe(30000);
    // Se descuentan las unidades base: 2 porciones + 1 entera (8) = 10.
    mercadoPagoInforma(pagada(idOrden, cobro.referenciaExterna, 30000));
    await notificar(idOrden).expect(200);
    expect(await stockActual()).toBe(10);
  });
});
