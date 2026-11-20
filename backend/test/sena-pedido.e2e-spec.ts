import { createHmac, randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { fechaLocalISO } from '../src/common/utils/fechas';
import { ErrorDeNegocio } from '../src/common/errores/excepciones';
import { hashearContrasena } from '../src/common/utils/contrasena';
import type { Configuracion } from '../src/config/configuracion';
import { configuracionSeed } from '../src/database/seeds/configuracion.seed';
import { estadosPedidoSeed } from '../src/database/seeds/estados-pedido.seed';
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
import {
  EstadoPedido,
  NombreEstadoPedido,
} from '../src/modules/pedidos-produccion/pedidos/entities/estado-pedido.entity';
import {
  CanalOrigenPedido,
  Pedido,
} from '../src/modules/pedidos-produccion/pedidos/entities/pedido.entity';
import { EstimacionCostoTorta } from '../src/modules/pedidos-produccion/pedidos/entities/estimacion-costo-torta.entity';
import { TipoPedido } from '../src/modules/pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';
import { EstadoPago } from '../src/modules/punto-venta/pagos/entities/pago.entity';
import { Pago } from '../src/modules/punto-venta/pagos/entities/pago.entity';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';
import { SenaImpagaService } from '../src/modules/tienda-online/pagos-online/sena-impaga.service';

const CORREO_A = 'sena.a.e2e@sweetvg.test';
const CORREO_B = 'sena.b.e2e@sweetvg.test';
const CORREO_ADMIN = 'sena.admin.e2e@sweetvg.test';
/** Un cliente cargado en el local: tiene correo, pero no cuenta en la tienda. */
const CORREO_LOCAL = 'sena.local.e2e@sweetvg.test';
const CLAVE = 'Clave2026';
const SECRETO = 'secreto-de-prueba-del-webhook';

const HORA = 3_600_000;
const SENA = 25000;
/** Un sábado lejano: con 2 días de producción se empieza el jueves 3 (viernes 4 y jueves 3). */
const RETIRO = new Date('2026-12-05T13:00:00.000Z');

/**
 * MercadoPago simulado: no sale a internet, pero conserva la verificación de firma real
 * (que es lo que impide que cualquiera confirme un pago).
 */
class MercadoPagoDePrueba extends MercadoPagoService {
  cobros: DatosDeCobro[] = [];
  ordenes = new Map<string, OrdenExterna>();
  canceladas: string[] = [];
  ultimaOrden = '';

  constructor() {
    super({
      get: () => ({
        mercadoPago: { accessToken: 'token', webhookSecret: SECRETO },
      }),
    } as unknown as ConfigService<{ app: Configuracion }, true>);
  }

  override crearCobro(datos: DatosDeCobro): Promise<CobroCreado> {
    this.cobros.push(datos);
    this.ultimaOrden = `ord-${datos.referenciaExterna}-${this.cobros.length}`;
    return Promise.resolve({
      idOrden: this.ultimaOrden,
      urlPago: `https://mercadopago.example/checkout?order_id=${this.ultimaOrden}`,
    });
  }

  override obtenerOrden(id: string): Promise<OrdenExterna> {
    const orden = this.ordenes.get(id);
    if (!orden) {
      return Promise.reject(
        new ErrorDeNegocio(
          `orden ${id} desconocida`,
          503,
          'SERVICIO_NO_DISPONIBLE',
        ),
      );
    }
    return Promise.resolve(orden);
  }

  override cancelarOrden(id: string): Promise<void> {
    this.canceladas.push(id);
    const orden = this.ordenes.get(id);
    if (orden?.estado === 'pendiente') {
      this.ordenes.set(id, { ...orden, estado: 'rechazado' });
    }
    return Promise.resolve();
  }
}

describe('Seña de un pedido (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let mercadoPago: MercadoPagoDePrueba;
  let correos: MensajeCorreo[] = [];
  /** Destinatarios cuyo correo falla al enviarse. */
  let correosQueFallan: string[] = [];
  let tokenA: string;
  let tokenB: string;
  let tokenAdmin: string;
  let clienteAId: string;
  let adminId: string;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "email" IN ('${CORREO_A}', '${CORREO_B}', '${CORREO_ADMIN}', '${CORREO_LOCAL}')`;

  async function limpiarPedidos() {
    const pedidos = `SELECT "id" FROM "pedido" WHERE "clienteId" IN (${personas})`;
    await dataSource.query(
      `DELETE FROM "pago" WHERE "pedidoId" IN (${pedidos})`,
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

  async function crearCliente(email: string, nombre: string) {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: 'Cliente' });
    const persona = await dataSource.getRepository(Persona).save({
      nombre,
      apellido: 'Seña',
      telefono: '3751 555555',
      email,
    });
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

  async function crearAdministrador() {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: 'Administrador' });
    const persona = await dataSource.getRepository(Persona).save({
      nombre: 'Vane',
      apellido: 'Administradora',
      telefono: null,
      email: CORREO_ADMIN,
    });
    const usuario = await dataSource.getRepository(Usuario).save({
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
      .send({ email: CORREO_ADMIN, contrasena: CLAVE })
      .expect(200);
    return { usuarioId: usuario.id, token: body.token as string };
  }

  /**
   * Un pedido de torta que el cliente compró en la tienda y todavía está pagando la seña: queda
   * apartado ("Pendiente de seña", sin solicitud) hasta que la seña se acredita.
   */
  async function crearPedido(
    datos: {
      clienteId?: string;
      limiteSena?: Date;
      estado?: NombreEstadoPedido;
    } = {},
  ) {
    const estado = await dataSource
      .getRepository(EstadoPedido)
      .findOneByOrFail({
        nombre: datos.estado ?? NombreEstadoPedido.PendienteDeSena,
      });
    const pedido = await dataSource.getRepository(Pedido).save({
      fechaPedido: new Date(),
      fechaEntregaComprometida: RETIRO,
      canalOrigen: CanalOrigenPedido.Online,
      tipoPedido: TipoPedido.Torta,
      cubierta: 'Crema',
      tematica: 'Unicornio',
      dedicatoria: null,
      notasProduccion: null,
      imagenesReferencia: [],
      montoTotal: SENA * 2,
      porcentajeSena: 50,
      // El plazo que el pedido guarda al crearse (los valores por defecto).
      plazoCancelacionHoras: 24,
      montoSena: SENA,
      fechaLimiteSena: datos.limiteSena ?? new Date(Date.now() + 48 * HORA),
      fechaAcreditacionSena: null,
      notaParaCliente: null,
      motivoCancelacion: null,
      cliente: { id: datos.clienteId ?? clienteAId },
      estado,
    });
    // 12 horas de trabajo: 2 días de producción con jornadas de 8 horas.
    await dataSource.getRepository(EstimacionCostoTorta).save({
      costoDiseno: 0,
      descripcionInsumosEspeciales: null,
      montoInsumosEspeciales: 0,
      horasManoObra: 12,
      valorHoraAplicado: 5000,
      fechaHora: new Date(),
      pedido: { id: pedido.id },
      usuario: { id: adminId },
    });
    return pedido;
  }

  const verPedido = (id: string) =>
    dataSource.getRepository(Pedido).findOneOrFail({
      where: { id },
      relations: {
        estado: true,
        ordenDeProduccion: true,
        cambios: { estado: true, usuario: true },
      },
    });

  const pagosDe = (pedidoId: string) =>
    dataSource
      .getRepository(Pago)
      .find({ where: { pedido: { id: pedidoId } } });

  const pagarSena = (pedidoId: string, token = tokenA) =>
    http().post(`/api/pagos-online/pedidos/${pedidoId}/sena`).set(como(token));

  /** Una notificación de MercadoPago sobre una orden, firmada como lo hace MercadoPago. */
  function notificar(idOrden: string) {
    const ts = String(Date.now());
    const idPedido = randomUUID();
    const firma = createHmac('sha256', SECRETO)
      .update(`id:${idOrden};request-id:${idPedido};ts:${ts};`)
      .digest('hex');
    return http()
      .post('/api/pagos-online/webhook')
      .query({ 'data.id': idOrden, type: 'order' })
      .set('x-request-id', idPedido)
      .set('x-signature', `ts=${ts},v1=${firma}`)
      .send({
        type: 'order',
        action: 'order.processed',
        data: { id: idOrden },
      });
  }

  const mercadoPagoInforma = (orden: OrdenExterna) =>
    mercadoPago.ordenes.set(orden.id, orden);

  const pagada = (monto = SENA): OrdenExterna => ({
    id: mercadoPago.ultimaOrden,
    estado: 'aprobado',
    montoPagado: monto,
    referenciaExterna: mercadoPago.cobros.at(-1)?.referenciaExterna ?? null,
  });

  const correosPara = (email: string) =>
    correos.filter((c) => c.para === email);

  beforeAll(async () => {
    mercadoPago = new MercadoPagoDePrueba();
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MercadoPagoService)
      .useValue(mercadoPago)
      .overrideProvider(CorreoService)
      .useValue({
        enviar: (mensaje: MensajeCorreo) => {
          if (correosQueFallan.includes(mensaje.para)) {
            return Promise.reject(new Error('No se pudo enviar el correo.'));
          }
          correos.push(mensaje);
          return Promise.resolve();
        },
      })
      .compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    dataSource = app.get(DataSource);

    await configuracionSeed.ejecutar(dataSource);
    await mediosPagoSeed.ejecutar(dataSource);
    await estadosPedidoSeed.ejecutar(dataSource);

    await limpiarTodo();
    const a = await crearCliente(CORREO_A, 'Ana');
    tokenA = a.token;
    clienteAId = a.id;
    tokenB = (await crearCliente(CORREO_B, 'Beto')).token;
    const admin = await crearAdministrador();
    tokenAdmin = admin.token;
    adminId = admin.usuarioId;
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  beforeEach(async () => {
    await limpiarPedidos();
    correos = [];
    correosQueFallan = [];
    mercadoPago.cobros = [];
    mercadoPago.ordenes.clear();
    mercadoPago.canceladas = [];
  });

  describe('iniciar el pago de la seña', () => {
    it('hace falta tener sesión', async () => {
      const pedido = await crearPedido();
      await http()
        .post(`/api/pagos-online/pedidos/${pedido.id}/sena`)
        .expect(401);
    });

    it('solo un cliente puede pagarla', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id, tokenAdmin).expect(403);
    });

    it('cobra la seña del pedido y devuelve la dirección del checkout', async () => {
      const pedido = await crearPedido();

      const { body } = await pagarSena(pedido.id).expect(200);

      expect(body.montoSena).toBe(SENA);
      expect(body.numeroPedido).toBe(pedido.numeroPedido);
      expect(body.urlPago).toContain('mercadopago.example');
      const cobro = mercadoPago.cobros[0];
      expect(cobro.items).toEqual([
        {
          titulo: `Seña del pedido N° ${pedido.numeroPedido}`,
          cantidad: 1,
          precioUnitario: SENA,
        },
      ]);
      expect(cobro.urlRetorno).toMatch(new RegExp(`/pedido/${pedido.id}$`));
      const pagos = await pagosDe(pedido.id);
      expect(pagos).toHaveLength(1);
      expect(pagos[0]).toMatchObject({
        tipo: 'Sena',
        estado: EstadoPago.PendienteConfirmacion,
        monto: SENA,
      });
      // El pedido sigue pendiente hasta que se acredite el pago.
      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.PendienteDeSena,
      );
    });

    it('no deja pagar la seña de un pedido ajeno', async () => {
      const pedido = await crearPedido();
      const { status, body } = await pagarSena(pedido.id, tokenB);
      expect(status).toBe(404);
      expect(body.erroresGenerales[0]).toBe('No encontramos ese pedido.');
    });

    it('pasado el tiempo para pagar no deja pagar', async () => {
      const pedido = await crearPedido({
        limiteSena: new Date(Date.now() - HORA),
      });
      const { status, body } = await pagarSena(pedido.id);
      expect(status).toBe(409);
      expect(body.erroresGenerales[0]).toMatch(/tiempo para pagar la seña/);
    });

    it('si el cliente reintenta, cancela la orden anterior y reabre el mismo pago', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      const primera = mercadoPago.ultimaOrden;

      await pagarSena(pedido.id).expect(200);

      expect(mercadoPago.canceladas).toContain(primera);
      expect(mercadoPago.ultimaOrden).not.toBe(primera);
      expect(await pagosDe(pedido.id)).toHaveLength(1);
    });

    it('al reintentar, el pedido sigue apartado por otra espera completa', async () => {
      const pedido = await crearPedido({
        limiteSena: new Date(Date.now() + 60_000),
      });

      await pagarSena(pedido.id).expect(200);

      const [{ minutosEsperaPago }] = await dataSource.query(
        `SELECT "minutosEsperaPago" FROM "configuracion_sistema"`,
      );
      const limite = (await verPedido(pedido.id)).fechaLimiteSena as Date;
      expect(limite.getTime()).toBeGreaterThan(
        Date.now() + (minutosEsperaPago - 1) * 60_000,
      );
    });
  });

  describe('confirmación del pago (webhook)', () => {
    it('al acreditarse la seña el pedido pasa a Señado y se genera la orden de producción', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());

      await notificar(mercadoPago.ultimaOrden).expect(200);

      const actual = await verPedido(pedido.id);
      expect(actual.estado.nombre).toBe(NombreEstadoPedido.Senado);
      expect(actual.fechaAcreditacionSena).toBeInstanceOf(Date);
      expect(actual.ordenDeProduccion).toMatchObject({
        tiempoEstimadoDias: 2,
        fechaInicioSugerida: '2026-12-03',
        ajusteManual: 0,
        estado: 'Pendiente',
      });
      // Queda anotado el cambio de estado, sin usuario porque lo hizo el sistema.
      const cambio = actual.cambios.find(
        (c) => c.estado.nombre === NombreEstadoPedido.Senado,
      );
      expect(cambio).toBeDefined();
      expect(cambio?.usuario).toBeNull();
      expect((await pagosDe(pedido.id))[0].estado).toBe(EstadoPago.Completado);
      // Un pedido señado cuenta como compra del cliente.
      const cliente = await dataSource
        .getRepository(Cliente)
        .findOneByOrFail({ id: clienteAId });
      expect(cliente.fechaUltimaCompra).toBe(fechaLocalISO());
    });

    it('avisa al cliente (con el aviso de no reintegro) y al Administrador', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());

      await notificar(mercadoPago.ultimaOrden).expect(200);

      const alCliente = correosPara(CORREO_A);
      expect(alCliente).toHaveLength(1);
      expect(alCliente[0].asunto).toContain('confirmado');
      expect(alCliente[0].texto).toContain(
        'Si cancelás este pedido, la seña abonada no será reintegrada.',
      );
      const alAdmin = correosPara(CORREO_ADMIN);
      expect(alAdmin.length).toBeGreaterThanOrEqual(1);
      expect(alAdmin[0].asunto).toContain(`N° ${pedido.numeroPedido}`);
    });

    it('una notificación repetida no duplica la orden ni los correos', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());
      await notificar(mercadoPago.ultimaOrden).expect(200);
      const correosAntes = correos.length;

      await notificar(mercadoPago.ultimaOrden).expect(200);

      expect(correos).toHaveLength(correosAntes);
      const ordenes = await dataSource.query(
        `SELECT "id" FROM "orden_de_produccion" WHERE "pedidoId" = $1`,
        [pedido.id],
      );
      expect(ordenes).toHaveLength(1);
    });

    it('con un monto distinto no confirma el pedido y alerta al Administrador', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada(SENA - 1));

      await notificar(mercadoPago.ultimaOrden).expect(200);

      const actual = await verPedido(pedido.id);
      expect(actual.estado.nombre).toBe(NombreEstadoPedido.PendienteDeSena);
      expect(actual.ordenDeProduccion).toBeNull();
      expect(correosPara(CORREO_A)).toHaveLength(0);
      const alerta = correosPara(CORREO_ADMIN);
      expect(alerta).toHaveLength(1);
      expect(alerta[0].asunto).toContain('Revisar el pago');
    });

    it('una firma inválida se rechaza y no cambia nada', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());

      await http()
        .post('/api/pagos-online/webhook')
        .query({ 'data.id': mercadoPago.ultimaOrden, type: 'order' })
        .set('x-request-id', randomUUID())
        .set('x-signature', 'ts=1,v1=falsa')
        .send({ type: 'order', data: { id: mercadoPago.ultimaOrden } })
        .expect(401);

      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.PendienteDeSena,
      );
    });

    it('si la orden se rechaza, el pedido sigue pendiente y el cliente puede reintentar', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma({ ...pagada(0), estado: 'rechazado' });

      await notificar(mercadoPago.ultimaOrden).expect(200);

      expect((await pagosDe(pedido.id))[0].estado).toBe(EstadoPago.Rechazado);
      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.PendienteDeSena,
      );
      await pagarSena(pedido.id).expect(200);
    });

    it('una seña pagada no se puede pagar de nuevo', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());
      await notificar(mercadoPago.ultimaOrden).expect(200);

      const { status, body } = await pagarSena(pedido.id);

      expect(status).toBe(409);
      expect(body.erroresGenerales[0]).toBe(
        'La seña de este pedido ya fue pagada.',
      );
    });

    it('verificar el pago consulta a MercadoPago cuando el aviso no llegó', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());

      await http()
        .post(`/api/pagos-online/pedidos/${pedido.id}/verificar-sena`)
        .set(como(tokenA))
        .expect(200);

      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.Senado,
      );
    });
  });

  describe('pedido sin pagar: se descarta', () => {
    const cancelarVencidos = () =>
      app.get(SenaImpagaService).cancelarPedidosConSenaVencida();

    const existe = async (pedidoId: string) =>
      (await dataSource.getRepository(Pedido).findOneBy({ id: pedidoId })) !==
      null;

    it('si el tiempo para pagar pasó, el pedido se descarta sin dejar rastro ni avisar: no hubo compra', async () => {
      const pedido = await crearPedido({
        limiteSena: new Date(Date.now() - HORA),
      });

      await cancelarVencidos();

      expect(await existe(pedido.id)).toBe(false);
      expect(await pagosDe(pedido.id)).toHaveLength(0);
      expect(correos).toHaveLength(0);
    });

    it('no toca un pedido que todavía está en plazo', async () => {
      const pedido = await crearPedido();

      await cancelarVencidos();

      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.PendienteDeSena,
      );
      expect(correos).toHaveLength(0);
    });

    it('si el cliente había pagado y el aviso no llegó, queda señado en lugar de descartarse', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());
      await dataSource
        .getRepository(Pedido)
        .update(pedido.id, { fechaLimiteSena: new Date(Date.now() - HORA) });

      await cancelarVencidos();

      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.Senado,
      );
    });

    it('cierra el cobro abierto: la orden sin pagar se cancela, el pedido se descarta y ya no se puede pagar', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma({ ...pagada(0), estado: 'pendiente' });
      await dataSource
        .getRepository(Pedido)
        .update(pedido.id, { fechaLimiteSena: new Date(Date.now() - HORA) });

      await cancelarVencidos();

      expect(mercadoPago.canceladas).toContain(mercadoPago.ultimaOrden);
      expect(await existe(pedido.id)).toBe(false);
      expect(await pagosDe(pedido.id)).toHaveLength(0);
      await pagarSena(pedido.id).expect(404);
      // Un aviso tardío de esa orden no rompe nada ni revive el pedido.
      await notificar(mercadoPago.ultimaOrden).expect(200);
      expect(await existe(pedido.id)).toBe(false);
    });

    it('una seña que llega a un pedido ya cancelado no lo reactiva y alerta al Administrador', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      // El pedido se cancela por otra vía (por ejemplo, otra corrida) y después llega el pago.
      const cancelado = await dataSource
        .getRepository(EstadoPedido)
        .findOneByOrFail({ nombre: NombreEstadoPedido.Cancelado });
      await dataSource
        .getRepository(Pedido)
        .update(pedido.id, { estado: { id: cancelado.id } });
      mercadoPagoInforma(pagada());

      await notificar(mercadoPago.ultimaOrden).expect(200);

      const actual = await verPedido(pedido.id);
      expect(actual.estado.nombre).toBe(NombreEstadoPedido.Cancelado);
      expect(actual.ordenDeProduccion).toBeNull();
      // El dinero se cobró: el pago queda registrado.
      expect((await pagosDe(pedido.id))[0].estado).toBe(EstadoPago.Completado);
      const alerta = correosPara(CORREO_ADMIN);
      expect(alerta).toHaveLength(1);
      expect(alerta[0].texto).toContain('ya se había cancelado');
    });
  });

  describe('cancelar antes de pagar la seña', () => {
    const desistir = (
      pedidoId: string,
      token = tokenA,
      estadoVisto: string = NombreEstadoPedido.PendienteDeSena,
    ) =>
      http()
        .post(`/api/mis-pedidos/pedidos/${pedidoId}/cancelar`)
        .set(como(token))
        .send({ estadoVisto });

    it('hace falta tener sesión', async () => {
      const pedido = await crearPedido();

      await http()
        .post(`/api/mis-pedidos/pedidos/${pedido.id}/cancelar`)
        .send({ estadoVisto: 'PendienteDeSena' })
        .expect(401);
    });

    it('exige decir qué estado vio el cliente', async () => {
      const pedido = await crearPedido();

      await http()
        .post(`/api/mis-pedidos/pedidos/${pedido.id}/cancelar`)
        .set(como(tokenA))
        .send({})
        .expect(400);

      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.PendienteDeSena,
      );
    });

    it('lo que se está pagando no se cancela: si no paga la seña, se descarta solo', async () => {
      const pedido = await crearPedido();

      const { body } = await desistir(pedido.id).expect(409);

      expect(body.erroresGenerales[0]).toContain('se descarta solo');
      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.PendienteDeSena,
      );
      expect(correos).toHaveLength(0);
    });

    it('no deja cancelar el pedido de otro cliente', async () => {
      const pedido = await crearPedido();

      await desistir(pedido.id, tokenB).expect(404);

      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.PendienteDeSena,
      );
    });
  });

  describe('cancelar un pedido ya señado', () => {
    const cancelar = (pedidoId: string, token = tokenA) =>
      http()
        .post(`/api/mis-pedidos/pedidos/${pedidoId}/cancelar`)
        .set(como(token))
        .send({ estadoVisto: NombreEstadoPedido.Senado });

    /** Un pedido que el cliente pagó de verdad, por el mismo camino que en producción. */
    async function crearPedidoSenado() {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());
      await notificar(mercadoPago.ultimaOrden).expect(200);
      return pedido;
    }

    const pasarA = async (pedidoId: string, nombre: NombreEstadoPedido) => {
      const estado = await dataSource
        .getRepository(EstadoPedido)
        .findOneByOrFail({ nombre });
      await dataSource
        .getRepository(Pedido)
        .update(pedidoId, { estado: { id: estado.id } });
    };

    it('dentro del plazo lo cancela, la seña no se reintegra y la orden de producción se elimina', async () => {
      const pedido = await crearPedidoSenado();
      expect((await verPedido(pedido.id)).ordenDeProduccion).not.toBeNull();

      const { body } = await cancelar(pedido.id).expect(200);

      expect(body).toMatchObject({
        estado: 'Cancelado',
        // La seña sigue contando como pagada: no hay reintegro.
        montoAbonado: SENA,
        mensaje: 'El cliente canceló el pedido. La seña no se reintegra.',
        cancelacion: null,
      });
      const actual = await verPedido(pedido.id);
      expect(actual.estado.nombre).toBe(NombreEstadoPedido.Cancelado);
      expect(actual.ordenDeProduccion).toBeNull();
      const cambio = actual.cambios.find(
        (c) => c.estado.nombre === NombreEstadoPedido.Cancelado,
      );
      expect(cambio?.usuario).not.toBeNull();
      const pagos = await pagosDe(pedido.id);
      expect(pagos).toHaveLength(1);
      expect(pagos[0].estado).toBe(EstadoPago.Completado);
    });

    it('le confirma al cliente que la seña no se reintegra y avisa a los Administradores', async () => {
      const pedido = await crearPedidoSenado();
      correos = [];

      await cancelar(pedido.id).expect(200);

      const alCliente = correosPara(CORREO_A);
      expect(alCliente).toHaveLength(1);
      expect(alCliente[0].texto).toContain('no se reintegra');
      expect(alCliente[0].texto).toContain('25.000');
      const alAdministrador = correosPara(CORREO_ADMIN);
      expect(alAdministrador).toHaveLength(1);
      expect(alAdministrador[0].texto).toContain('queda retenida');
    });

    it('el panel lista los pedidos que cancelaron los clientes, con la seña retenida', async () => {
      const senado = await crearPedidoSenado();
      await cancelar(senado.id).expect(200);
      const otro = await crearPedidoSenado();
      await cancelar(otro.id).expect(200);
      // Uno que canceló el negocio no es una cancelación del cliente.
      const delNegocio = await crearPedidoSenado();
      await pasarA(delNegocio.id, NombreEstadoPedido.Cancelado);

      const { body } = await http()
        .get('/api/pedidos/cancelados-por-clientes')
        .set(como(tokenAdmin))
        .expect(200);

      expect(
        body.find((p: { id: string }) => p.id === senado.id),
      ).toMatchObject({
        numero: senado.numeroPedido,
        cliente: 'Ana Seña',
        tipoPedidoEtiqueta: 'Torta personalizada',
        conSena: true,
        montoRetenido: SENA,
      });
      expect(body.some((p: { id: string }) => p.id === delNegocio.id)).toBe(
        false,
      );
      // Los más nuevos primero.
      const posicion = (id: string) =>
        body.findIndex((p: { id: string }) => p.id === id);
      expect(posicion(otro.id)).toBeLessThan(posicion(senado.id));
    });

    it('un pedido que el cliente canceló hace más de 7 días ya no figura en el aviso', async () => {
      const pedido = await crearPedidoSenado();
      await cancelar(pedido.id).expect(200);
      await dataSource.query(
        `UPDATE "cambio_estado_pedido" SET "fechaHora" = now() - interval '8 days' WHERE "pedidoId" = $1`,
        [pedido.id],
      );

      const { body } = await http()
        .get('/api/pedidos/cancelados-por-clientes')
        .set(como(tokenAdmin))
        .expect(200);

      expect(body.some((p: { id: string }) => p.id === pedido.id)).toBe(false);
    });

    it('un cliente no puede ver el aviso de cancelaciones del panel', async () => {
      await http()
        .get('/api/pedidos/cancelados-por-clientes')
        .set(como(tokenA))
        .expect(403);
    });

    it('mientras está en plazo, Mis Pedidos ofrece cancelar y avisa que la seña no se reintegra', async () => {
      const pedido = await crearPedidoSenado();

      const { body } = await http()
        .get(`/api/mis-pedidos/pedidos/${pedido.id}`)
        .set(como(tokenA))
        .expect(200);

      expect(body.cancelacion.aviso).toContain('no será reintegrada');
      expect(body.cancelacion.aviso).toContain('25.000');
    });

    it('pasado el plazo no lo cancela y deja el pedido como estaba', async () => {
      const pedido = await crearPedidoSenado();
      // Solo torta: el plazo es de 24 horas desde la acreditación.
      await dataSource.getRepository(Pedido).update(pedido.id, {
        fechaAcreditacionSena: new Date(Date.now() - 25 * HORA),
      });

      const { body } = await cancelar(pedido.id).expect(409);

      expect(body.erroresGenerales[0]).toContain('Ya pasó el plazo');
      const actual = await verPedido(pedido.id);
      expect(actual.estado.nombre).toBe(NombreEstadoPedido.Senado);
      expect(actual.ordenDeProduccion).not.toBeNull();
      const vista = await http()
        .get(`/api/mis-pedidos/pedidos/${pedido.id}`)
        .set(como(tokenA))
        .expect(200);
      expect(vista.body.cancelacion).toBeNull();
    });

    it('un pedido que ya entró en producción no se cancela', async () => {
      const pedido = await crearPedidoSenado();
      await pasarA(pedido.id, NombreEstadoPedido.EnProduccion);

      const { body } = await cancelar(pedido.id)
        // El cliente vio el pedido señado y entre tanto empezó la producción.
        .expect(409);

      expect(body.erroresGenerales[0]).toContain('cambió mientras lo mirabas');
      const vista = await http()
        .get(`/api/mis-pedidos/pedidos/${pedido.id}`)
        .set(como(tokenA))
        .expect(200);
      expect(vista.body.cancelacion).toBeNull();
    });

    it('si el cliente sabía que estaba en producción, el servidor igual lo rechaza', async () => {
      const pedido = await crearPedidoSenado();
      await pasarA(pedido.id, NombreEstadoPedido.EnProduccion);

      const { body } = await http()
        .post(`/api/mis-pedidos/pedidos/${pedido.id}/cancelar`)
        .set(como(tokenA))
        .send({ estadoVisto: NombreEstadoPedido.EnProduccion })
        .expect(409);

      expect(body.erroresGenerales[0]).toContain('ya entró en producción');
      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.EnProduccion,
      );
    });

    it('no deja cancelar el pedido señado de otro cliente', async () => {
      const pedido = await crearPedidoSenado();

      await cancelar(pedido.id, tokenB).expect(404);

      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.Senado,
      );
    });

    it('un pedido ya cancelado no se puede cancelar de nuevo', async () => {
      const pedido = await crearPedidoSenado();
      await cancelar(pedido.id).expect(200);

      const { body } = await cancelar(pedido.id).expect(409);

      expect(body.erroresGenerales).toEqual(['Este pedido ya está cancelado.']);
    });
  });

  describe('pedido listo y saldo online', () => {
    const avanzar = (pedidoId: string, estadoVisto: NombreEstadoPedido) =>
      http()
        .post(`/api/pedidos/${pedidoId}/avanzar`)
        .set(como(tokenAdmin))
        .send({ estadoVisto });

    const pagarSaldo = (pedidoId: string, token = tokenA) =>
      http()
        .post(`/api/pagos-online/pedidos/${pedidoId}/saldo`)
        .set(como(token));

    const cobrarEnElLocal = (pedidoId: string, monto = SENA) =>
      http()
        .post(`/api/pedidos/${pedidoId}/cobro`)
        .set(como(tokenAdmin))
        .send({
          medioPago: 'Efectivo',
          montoACobrar: monto,
          montoRecibido: monto,
        });

    const verComoCliente = async (pedidoId: string) =>
      (
        await http()
          .get(`/api/mis-pedidos/pedidos/${pedidoId}`)
          .set(como(tokenA))
          .expect(200)
      ).body;

    /** Un pedido con la seña pagada online, que avanza hasta quedar listo para retirar. */
    async function crearPedidoListo() {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());
      await notificar(mercadoPago.ultimaOrden).expect(200);
      await avanzar(pedido.id, NombreEstadoPedido.Senado).expect(200);
      correos = [];
      await avanzar(pedido.id, NombreEstadoPedido.EnProduccion).expect(200);
      return pedido;
    }

    it('al marcarlo listo, le avisa al cliente con el saldo y el enlace para pagarlo online', async () => {
      const pedido = await crearPedidoListo();

      const aviso = correosPara(CORREO_A);
      expect(aviso).toHaveLength(1);
      expect(aviso[0].asunto).toBe(
        `Tu pedido N° ${pedido.numeroPedido} está listo`,
      );
      expect(aviso[0].texto).toContain('25.000');
      expect(aviso[0].texto).toContain(`/pedido/${pedido.id}`);
      expect(aviso[0].texto).toContain('al retirarlo en el local');
    });

    it('a un cliente cargado en el local, sin cuenta en la tienda, le avisa sin el enlace de pago', async () => {
      const persona = await dataSource.getRepository(Persona).save({
        nombre: 'Lola',
        apellido: 'Local',
        telefono: '3751 444444',
        email: CORREO_LOCAL,
      });
      await dataSource.getRepository(Cliente).save({
        id: persona.id,
        estado: 'Activo',
        fechaRegistro: '2026-01-01',
        canalAlta: 'Presencial',
      });
      const pedido = await crearPedido({ clienteId: persona.id });
      await cobrarEnElLocal(pedido.id).expect((r) =>
        expect(r.status).toBeLessThan(300),
      );
      await avanzar(pedido.id, NombreEstadoPedido.Senado).expect(200);
      correos = [];
      await avanzar(pedido.id, NombreEstadoPedido.EnProduccion).expect(200);

      const aviso = correosPara(CORREO_LOCAL);
      expect(aviso).toHaveLength(1);
      expect(aviso[0].texto).toContain('lo abonás al retirarlo');
      expect(aviso[0].texto).not.toContain('/pedido/');
    });

    it('antes de que esté listo, el saldo no se puede pagar online', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());
      await notificar(mercadoPago.ultimaOrden).expect(200);

      const { body } = await pagarSaldo(pedido.id).expect(409);

      expect(body.erroresGenerales[0]).toContain(
        'cuando el pedido esté listo para retirar',
      );
      expect((await verComoCliente(pedido.id)).saldo).toBeNull();
    });

    it('paga el saldo online: se cobra lo que falta, al acreditarse queda pago, se le avisa y se puede entregar', async () => {
      const pedido = await crearPedidoListo();
      const listo = await verComoCliente(pedido.id);
      expect(listo.saldo).toEqual({
        monto: SENA,
        puedePagar: true,
        esperandoConfirmacion: false,
      });
      expect(listo.mensaje).toContain('Podés pagar el saldo');

      const { body } = await pagarSaldo(pedido.id).expect(200);

      expect(body).toMatchObject({
        pedidoId: pedido.id,
        numeroPedido: pedido.numeroPedido,
        montoSaldo: SENA,
      });
      expect(body.urlPago).toContain('mercadopago.example');
      const cobro = mercadoPago.cobros.at(-1)!;
      expect(cobro.items).toEqual([
        {
          titulo: `Saldo del pedido N° ${pedido.numeroPedido}`,
          cantidad: 1,
          precioUnitario: SENA,
        },
      ]);
      expect(cobro.urlRetorno).toMatch(new RegExp(`/pedido/${pedido.id}$`));
      // Mientras se confirma: el cliente no lo paga de nuevo y en el local no se cobra.
      expect((await verComoCliente(pedido.id)).saldo).toMatchObject({
        puedePagar: false,
        esperandoConfirmacion: true,
      });
      const enElLocal = await http()
        .get(`/api/pedidos/${pedido.id}/cobro`)
        .set(como(tokenAdmin))
        .expect(200);
      expect(enElLocal.body.cobro).toBeNull();
      expect(enElLocal.body.motivoSinCobro).toContain('billetera virtual');
      await cobrarEnElLocal(pedido.id).expect(409);

      correos = [];
      mercadoPagoInforma(pagada());
      await notificar(mercadoPago.ultimaOrden).expect(200);

      const saldos = (await pagosDe(pedido.id)).filter(
        (p) => p.tipo === 'Saldo',
      );
      expect(saldos).toHaveLength(1);
      expect(saldos[0].estado).toBe(EstadoPago.Completado);
      const pagado = await verComoCliente(pedido.id);
      expect(pagado).toMatchObject({
        saldo: null,
        saldoPendiente: 0,
        montoAbonado: SENA * 2,
      });
      expect(pagado.mensaje).toContain('ya está pago');
      const aviso = correosPara(CORREO_A);
      expect(aviso).toHaveLength(1);
      expect(aviso[0].asunto).toBe(
        `Recibimos el pago del saldo - Pedido N° ${pedido.numeroPedido}`,
      );
      // El local confirma la entrega: ya no queda saldo.
      await avanzar(pedido.id, NombreEstadoPedido.ListoParaEntrega).expect(200);
      expect((await verPedido(pedido.id)).estado.nombre).toBe(
        NombreEstadoPedido.Entregado,
      );
    });

    it('si el cliente reintenta, cancela la orden anterior y reabre el mismo pago', async () => {
      const pedido = await crearPedidoListo();
      await pagarSaldo(pedido.id).expect(200);
      const primera = mercadoPago.ultimaOrden;

      await pagarSaldo(pedido.id).expect(200);

      expect(mercadoPago.canceladas).toContain(primera);
      expect(
        (await pagosDe(pedido.id)).filter((p) => p.tipo === 'Saldo'),
      ).toHaveLength(1);
    });

    it('con el saldo ya pagado en el local, no se puede pagar online', async () => {
      const pedido = await crearPedidoListo();
      await cobrarEnElLocal(pedido.id).expect((r) =>
        expect(r.status).toBeLessThan(300),
      );

      const { body } = await pagarSaldo(pedido.id).expect(409);

      expect(body.erroresGenerales[0]).toBe(
        'El saldo de este pedido ya está pagado.',
      );
    });

    it('un monto distinto no se toma como saldo y se alerta al Administrador', async () => {
      const pedido = await crearPedidoListo();
      await pagarSaldo(pedido.id).expect(200);
      correos = [];
      mercadoPagoInforma(pagada(1000));

      await notificar(mercadoPago.ultimaOrden).expect(200);

      const saldo = (await pagosDe(pedido.id)).find((p) => p.tipo === 'Saldo');
      expect(saldo?.estado).toBe(EstadoPago.PendienteConfirmacion);
      const alerta = correosPara(CORREO_ADMIN);
      expect(alerta).toHaveLength(1);
      expect(alerta[0].asunto).toBe(
        `Revisar el pago del saldo del pedido N° ${pedido.numeroPedido}`,
      );
      expect(correosPara(CORREO_A)).toHaveLength(0);
    });

    it('no deja pagar el saldo de un pedido ajeno ni a quien no es cliente', async () => {
      const pedido = await crearPedidoListo();

      await pagarSaldo(pedido.id, tokenB).expect(404);
      await pagarSaldo(pedido.id, tokenAdmin).expect(403);
    });
  });

  describe('cobros de pedidos en Ventas del panel', () => {
    const cobros = (filtros: Record<string, unknown>, token = tokenAdmin) =>
      http()
        .get('/api/punto-venta/cobros-de-pedidos')
        .query(filtros)
        .set(como(token));

    it('lista la seña y el saldo cobrados, del más reciente al más antiguo, con su medio', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());
      await notificar(mercadoPago.ultimaOrden).expect(200);
      const cobro = await http()
        .post(`/api/pedidos/${pedido.id}/cobro`)
        .set(como(tokenAdmin))
        .send({
          medioPago: 'Efectivo',
          montoACobrar: SENA,
          montoRecibido: SENA,
        });
      expect(cobro.status).toBeLessThan(300);

      const { body } = await cobros({ numero: pedido.numeroPedido }).expect(
        200,
      );

      expect(body.total).toBe(2);
      expect(body.items).toEqual([
        expect.objectContaining({
          pedidoId: pedido.id,
          numeroPedido: pedido.numeroPedido,
          cliente: 'Ana Seña',
          concepto: 'Saldo',
          conceptoEtiqueta: 'Saldo',
          medioPago: 'Efectivo',
          monto: SENA,
        }),
        expect.objectContaining({
          concepto: 'Sena',
          conceptoEtiqueta: 'Seña',
          medioPago: 'Billetera virtual',
          monto: SENA,
        }),
      ]);
      const soloSenas = await cobros({
        numero: pedido.numeroPedido,
        concepto: 'Sena',
      }).expect(200);
      expect(soloSenas.body.items).toHaveLength(1);
    });

    it('un cobro que todavía espera la confirmación de MercadoPago no figura', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);

      const { body } = await cobros({ numero: pedido.numeroPedido }).expect(
        200,
      );

      expect(body.items).toEqual([]);
    });

    it('busca por cliente y valida los filtros junto a cada campo', async () => {
      const { body } = await cobros({ cliente: 'Ana Seña' }).expect(200);
      expect(Array.isArray(body.items)).toBe(true);

      const fechas = await cobros({
        desde: '2026-05-10',
        hasta: '2026-05-01',
      }).expect(422);
      expect(fechas.body.errores.hasta).toHaveLength(1);
      const concepto = await cobros({ concepto: 'Total' }).expect(400);
      expect(concepto.body.errores.concepto).toEqual(['Elegí seña o saldo.']);
    });

    it('un cliente no puede verlos', async () => {
      await cobros({}, tokenA).expect(403);
    });
  });

  describe('Mis Pedidos', () => {
    it('mientras se paga la seña el pedido no figura en la lista, pero su detalle permite reintentar el pago', async () => {
      const pedido = await crearPedido();

      const lista = await http()
        .get('/api/mis-pedidos')
        .set(como(tokenA))
        .expect(200);
      expect(lista.body.some((p: { id: string }) => p.id === pedido.id)).toBe(
        false,
      );

      const { body } = await http()
        .get(`/api/mis-pedidos/pedidos/${pedido.id}`)
        .set(como(tokenA))
        .expect(200);
      expect(body).toMatchObject({
        tipo: 'Pedido',
        numero: pedido.numeroPedido,
        estado: 'PendienteDeSena',
        estadoEtiqueta: 'Esperando el pago de la seña',
        montoTotal: SENA * 2,
        montoAbonado: 0,
        fechaLimiteCancelacion: null,
        // Lo que todavía se está pagando no se cancela: si no se paga, se descarta solo.
        cancelacion: null,
      });
      expect(body.mensaje).toContain('El pago de la seña no se completó');
      expect(body.sena).toMatchObject({
        monto: SENA,
        puedePagar: true,
        esperandoConfirmacion: false,
        aviso: 'Si cancelás este pedido, la seña abonada no será reintegrada.',
      });
    });

    it('mientras el pago espera su confirmación no deja pagar de nuevo', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);

      const { body } = await http()
        .get(`/api/mis-pedidos/pedidos/${pedido.id}`)
        .set(como(tokenA))
        .expect(200);

      expect(body.sena).toMatchObject({
        puedePagar: false,
        esperandoConfirmacion: true,
      });
      expect(body.mensaje).toContain('Estamos confirmando tu pago');
    });

    it('con la seña acreditada muestra lo abonado, el saldo y el plazo para cancelar', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());
      await notificar(mercadoPago.ultimaOrden).expect(200);

      const { body } = await http()
        .get(`/api/mis-pedidos/pedidos/${pedido.id}`)
        .set(como(tokenA))
        .expect(200);

      expect(body).toMatchObject({
        estado: 'Senado',
        montoAbonado: SENA,
        saldoPendiente: SENA,
        sena: null,
      });
      // Solo torta: 24 horas desde que se acreditó la seña.
      const acreditada = (await verPedido(pedido.id))
        .fechaAcreditacionSena as Date;
      expect(new Date(body.fechaLimiteCancelacion).getTime()).toBe(
        acreditada.getTime() + 24 * HORA,
      );
      expect(body.mensaje).toContain('no será reintegrada');
    });

    it('en cuanto la seña se acredita, el pedido aparece en la lista como Señado', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());
      await notificar(mercadoPago.ultimaOrden).expect(200);

      const { body } = await http()
        .get('/api/mis-pedidos')
        .set(como(tokenA))
        .expect(200);

      const filas = body.filter((p: { id: string }) => p.id === pedido.id);
      expect(filas).toHaveLength(1);
      expect(filas[0]).toMatchObject({
        estado: 'Senado',
        estadoEtiqueta: 'Señado',
      });
    });

    it('al entregarse, sale de Mis Pedidos y pasa al historial con la seña y el saldo, cada uno con su medio', async () => {
      const pedido = await crearPedido();
      await pagarSena(pedido.id).expect(200);
      mercadoPagoInforma(pagada());
      await notificar(mercadoPago.ultimaOrden).expect(200);
      // En el local: se cobra el saldo en efectivo y el pedido avanza hasta entregarse.
      const cobro = await http()
        .post(`/api/pedidos/${pedido.id}/cobro`)
        .set(como(tokenAdmin))
        .send({
          medioPago: 'Efectivo',
          montoACobrar: SENA,
          montoRecibido: SENA,
        });
      expect(cobro.status).toBeLessThan(300);
      for (const estadoVisto of [
        NombreEstadoPedido.Senado,
        NombreEstadoPedido.EnProduccion,
        NombreEstadoPedido.ListoParaEntrega,
      ]) {
        await http()
          .post(`/api/pedidos/${pedido.id}/avanzar`)
          .set(como(tokenAdmin))
          .send({ estadoVisto })
          .expect(200);
      }

      const enCurso = await http()
        .get('/api/mis-pedidos')
        .set(como(tokenA))
        .expect(200);
      expect(enCurso.body.some((p: { id: string }) => p.id === pedido.id)).toBe(
        false,
      );

      const { body } = await http()
        .get('/api/compras/historial')
        .set(como(tokenA))
        .expect(200);
      const fila = body.find((f: { id: string }) => f.id === pedido.id);
      expect(fila).toMatchObject({
        origen: 'Pedido',
        numero: pedido.numeroPedido,
        tipo: 'Torta personalizada',
        montoTotal: SENA * 2,
        pagos: [
          { concepto: 'Seña', medio: 'Billetera virtual', monto: SENA },
          { concepto: 'Saldo', medio: 'Efectivo', monto: SENA },
        ],
      });
      expect(fila.fechaHoraRetiroEfectivo).not.toBeNull();
      // Ya entregado no hay nada que cancelar ni que pagar.
      const detalle = await http()
        .get(`/api/mis-pedidos/pedidos/${pedido.id}`)
        .set(como(tokenA))
        .expect(200);
      expect(detalle.body).toMatchObject({
        estado: 'Entregado',
        fechaLimiteCancelacion: null,
        cancelacion: null,
        saldoPendiente: 0,
        saldo: null,
      });
    });

    it('un cliente no ve los pedidos de otro', async () => {
      const pedido = await crearPedido();

      await http()
        .get(`/api/mis-pedidos/pedidos/${pedido.id}`)
        .set(como(tokenB))
        .expect(404);
      const { body } = await http()
        .get('/api/mis-pedidos')
        .set(como(tokenB))
        .expect(200);
      expect(body.some((p: { id: string }) => p.id === pedido.id)).toBe(false);
    });
  });
});
