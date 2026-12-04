import { createHmac, randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import type { Configuracion } from '../src/config/configuracion';
import { catalogoSeed } from '../src/database/seeds/catalogo.seed';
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
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';
import { MercadoPagoSimulado } from './mercadopago-simulado';
import { agregarStockDePrueba } from './stock-de-prueba';

const CORREO_CLIENTE = 'flujo.cliente.e2e@sweetvg.test';
const CORREO_EMPLEADO = 'flujo.empleado.e2e@sweetvg.test';
const CLAVE = 'Clave2026';
const SECRETO = 'secreto-de-prueba-del-flujo';

/**
 * El recorrido central del negocio, en una sola historia y por la API (como lo haría el frontend):
 * el cliente arma y compra una torta, paga la seña, el pedido entra a producción, se avanza hasta
 * que está lista, se cobra el saldo en el local, se entrega y pasa al historial del cliente.
 */
describe('Recorrido completo de una torta: compra, seña, producción y entrega (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenCliente: string;
  let tokenEmpleado: string;
  let clienteId: string;
  let usuarioEmpleadoId: string;
  let quitarStock: () => Promise<void>;
  let correos: MensajeCorreo[] = [];
  const mercadoPago = new MercadoPagoSimulado(SECRETO);

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "email" IN ('${CORREO_CLIENTE}', '${CORREO_EMPLEADO}')`;
  const pedidos = `SELECT "id" FROM "pedido" WHERE "clienteId" IN (${personas})`;

  async function limpiarPedidos() {
    // Al iniciar la producción se descuentan insumos: esos movimientos quedan a nombre del empleado.
    await dataSource.query(
      `DELETE FROM "movimiento_insumo" WHERE "usuarioId" IN (SELECT "id" FROM "usuario" WHERE "personaId" IN (${personas}))`,
    );
    await dataSource.query(
      `DELETE FROM "reserva_insumo" WHERE "pedidoId" IN (${pedidos})`,
    );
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

  async function crearPersona(
    email: string,
    nombre: string,
    rol: 'Cliente' | 'Empleado',
  ) {
    const rolEntidad = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: rol });
    const persona = await dataSource
      .getRepository(Persona)
      .save({ nombre, apellido: 'Flujo', telefono: '3751 444444', email });
    const usuario = await dataSource.getRepository(Usuario).save({
      persona,
      rol: rolEntidad,
      contrasena: await hashearContrasena(CLAVE),
      activo: true,
    });
    return { persona, usuarioId: usuario.id };
  }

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

  const avanzar = (id: string, estadoVisto: string) =>
    http()
      .post(`/api/pedidos/${id}/avanzar`)
      .set(como(tokenEmpleado))
      .send({ estadoVisto });

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MercadoPagoService)
      .useValue(mercadoPago)
      .overrideProvider(CorreoService)
      .useValue({
        enviar: (mensaje: MensajeCorreo) => {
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
    await catalogoSeed.ejecutar(dataSource);
    // Comprar reserva insumos: no se depende del stock real de la base de desarrollo.
    quitarStock = await agregarStockDePrueba(dataSource);

    await limpiarTodo();
    const cliente = await crearPersona(CORREO_CLIENTE, 'Sofia', 'Cliente');
    clienteId = cliente.persona.id;
    await dataSource.getRepository(Cliente).save({
      id: clienteId,
      estado: 'Activo',
      fechaRegistro: '2026-01-01',
      canalAlta: 'Online',
    });
    const empleado = await crearPersona(CORREO_EMPLEADO, 'Ema', 'Empleado');
    usuarioEmpleadoId = empleado.usuarioId;
    await dataSource.getRepository(Empleado).save({
      id: empleado.persona.id,
      fechaAlta: '2026-01-01',
      primerLogin: false,
    });

    tokenCliente = (
      await http()
        .post('/api/auth/tienda/login')
        .send({ email: CORREO_CLIENTE, contrasena: CLAVE })
        .expect(200)
    ).body.token;
    tokenEmpleado = (
      await http()
        .post('/api/auth/panel/login')
        .send({ email: CORREO_EMPLEADO, contrasena: CLAVE })
        .expect(200)
    ).body.token;
  }, 60_000);

  afterAll(async () => {
    try {
      await limpiarTodo();
    } finally {
      // El stock de prueba se quita aunque la limpieza falle: no debe quedar en la base de desarrollo.
      await quitarStock();
      await app.close();
    }
  });

  it('la torta recorre el sistema desde la compra hasta el historial del cliente', async () => {
    // 1. El cliente elige el primer retiro disponible y arma una torta de un piso.
    const horarios = await http()
      .get('/api/solicitudes/horarios-retiro')
      .query({ tipo: 'Torta' })
      .set(como(tokenCliente))
      .expect(200);
    const dia = horarios.body.dias.find(
      (d: { horas: string[] }) => d.horas.length > 0,
    );
    const armado = {
      tipoPedido: 'Torta',
      cubierta: 'Crema',
      pisos: [
        {
          forma: 'Redonda',
          pesoKg: 2,
          sabor: 'Chocolate',
          relleno: 'DulceDeLeche',
        },
      ],
      fecha: dia.fecha as string,
      hora: dia.horas[0] as string,
      tematica: 'Unicornios',
      dedicatoria: 'Feliz cumple Sofi',
    };

    // 2. El servidor calcula el precio y la seña que el cliente ve en el resumen.
    const precio = await http()
      .post('/api/solicitudes/estimar')
      .set(como(tokenCliente))
      .send({
        tipoPedido: armado.tipoPedido,
        cubierta: armado.cubierta,
        pisos: armado.pisos,
      })
      .expect(200);
    const sena: number = precio.body.senaEstimada;
    expect(sena).toBeGreaterThan(0);

    // 3. "Confirmar y pagar la seña": el pedido queda apartado y se abre el cobro.
    const compra = await http()
      .post('/api/mis-pedidos')
      .set(como(tokenCliente))
      .send({ montoSenaInformado: sena, ...armado })
      .expect(201);
    const pedidoId: string = compra.body.pedidoId;
    expect(compra.body.urlPago).toContain('mercadopago.example');
    expect(mercadoPago.cobros[0].items[0].precioUnitario).toBe(sena);

    // Apartado: todavía no figura en Mis pedidos ni en el panel, y no hay producción.
    const antes = await http()
      .get('/api/mis-pedidos')
      .set(como(tokenCliente))
      .expect(200);
    expect(antes.body.map((p: { id: string }) => p.id)).not.toContain(pedidoId);
    const ordenesAntes = await http()
      .get('/api/pedidos/agenda-produccion')
      .set(como(tokenEmpleado))
      .expect(200);
    expect(
      ordenesAntes.body.ordenes.map((o: { pedidoId: string }) => o.pedidoId),
    ).not.toContain(pedidoId);

    // 4. El cliente paga en MercadoPago y llega el aviso firmado: la seña se acredita.
    mercadoPago.pagar(mercadoPago.ultimaOrden, sena);
    await notificar(mercadoPago.ultimaOrden).expect(200);

    // 5. El pedido nace "Señado", aparece en Mis pedidos y se genera la orden de producción.
    const detalle = await http()
      .get(`/api/mis-pedidos/pedidos/${pedidoId}`)
      .set(como(tokenCliente))
      .expect(200);
    expect(detalle.body.estado).toBe('Senado');
    expect(detalle.body.fechaLimiteCancelacion).not.toBeNull();
    const despues = await http()
      .get('/api/mis-pedidos')
      .set(como(tokenCliente))
      .expect(200);
    expect(despues.body.map((p: { id: string }) => p.id)).toContain(pedidoId);
    const avisoSena = correos.find((c) => c.para === CORREO_CLIENTE);
    expect(avisoSena?.asunto).toContain('confirmado');
    expect(avisoSena?.texto).toContain(
      'Si cancelás este pedido, la seña abonada no será reintegrada.',
    );

    const agenda = await http()
      .get('/api/pedidos/agenda-produccion')
      .set(como(tokenEmpleado))
      .expect(200);
    const orden = agenda.body.ordenes.find(
      (o: { pedidoId: string }) => o.pedidoId === pedidoId,
    );
    expect(orden).toMatchObject({
      estado: 'Senado',
      siguienteEstado: { estado: 'EnProduccion' },
    });

    // 6. El empleado inicia la producción: el cliente ya no puede cancelar.
    const enProduccion = await avanzar(pedidoId, 'Senado').expect(200);
    expect(enProduccion.body.estado).toBe('EnProduccion');
    await http()
      .post(`/api/mis-pedidos/pedidos/${pedidoId}/cancelar`)
      .set(como(tokenCliente))
      .send({ estadoVisto: 'EnProduccion' })
      .expect((res) => expect(res.status).toBeGreaterThanOrEqual(400));

    // 7. Se marca como listo: al cliente le llega el aviso con el saldo para pagar.
    correos = [];
    const listo = await avanzar(pedidoId, 'EnProduccion').expect(200);
    expect(listo.body.estado).toBe('ListoParaEntrega');
    expect(correos.some((c) => c.para === CORREO_CLIENTE)).toBe(true);

    // 8. Con saldo pendiente no se puede entregar.
    const sinSaldo = await avanzar(pedidoId, 'ListoParaEntrega').expect(409);
    expect(sinSaldo.body.erroresGenerales[0]).toMatch(/saldo pendiente/);

    // 9. En el local se cobra el saldo (el sistema lo registra, no mueve el dinero).
    const cobro = await http()
      .get(`/api/pedidos/${pedidoId}/cobro`)
      .set(como(tokenEmpleado))
      .expect(200);
    expect(cobro.body.cobro.tipo).toBe('Saldo');
    const saldo: number = cobro.body.cobro.monto;
    expect(saldo).toBeCloseTo(sena, 2);
    await http()
      .post(`/api/pedidos/${pedidoId}/cobro`)
      .set(como(tokenEmpleado))
      .send({
        medioPago: 'Efectivo',
        montoACobrar: saldo,
        montoRecibido: saldo,
      })
      .expect((res) => expect(res.status).toBeLessThan(300));

    // 10. Se entrega: sale de Mis pedidos y pasa al historial, con la seña y el saldo.
    const entregado = await avanzar(pedidoId, 'ListoParaEntrega').expect(200);
    expect(entregado.body.estado).toBe('Entregado');
    const enCurso = await http()
      .get('/api/mis-pedidos')
      .set(como(tokenCliente))
      .expect(200);
    expect(enCurso.body.map((p: { id: string }) => p.id)).not.toContain(
      pedidoId,
    );
    const historial = await http()
      .get('/api/compras/historial')
      .set(como(tokenCliente))
      .expect(200);
    const fila = historial.body.find((f: { id: string }) => f.id === pedidoId);
    expect(fila).toMatchObject({
      origen: 'Pedido',
      tipo: 'Torta personalizada',
      pagos: [
        { concepto: 'Seña', medio: 'Billetera virtual', monto: sena },
        { concepto: 'Saldo', medio: 'Efectivo', monto: saldo },
      ],
    });

    // 11. Queda registrado quién hizo cada cambio de estado (la seña la acreditó el sistema).
    const cambios: { estado: string; usuarioId: string | null }[] =
      await dataSource.query(
        `SELECT e."nombre" AS "estado", c."usuarioId"
         FROM "cambio_estado_pedido" c JOIN "estado_pedido" e ON e."id" = c."estadoId"
         WHERE c."pedidoId" = $1 ORDER BY c."fechaHora"`,
        [pedidoId],
      );
    expect(cambios.map((c) => c.estado)).toEqual([
      'PendienteDeSena',
      'Senado',
      'EnProduccion',
      'ListoParaEntrega',
      'Entregado',
    ]);
    expect(cambios.find((c) => c.estado === 'Senado')?.usuarioId).toBeNull();
    expect(cambios.find((c) => c.estado === 'EnProduccion')?.usuarioId).toBe(
      usuarioEmpleadoId,
    );
  });
});
