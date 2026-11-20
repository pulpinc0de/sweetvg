import { INestApplication } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { ErrorDeNegocio } from '../src/common/errores/excepciones';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { fechaLocalISO, sumarDias } from '../src/common/utils/fechas';
import type { Configuracion } from '../src/config/configuracion';
import {
  CorreoService,
  type MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import { AlmacenamientoService } from '../src/integraciones/almacenamiento/almacenamiento.service';
import {
  MercadoPagoService,
  type CobroCreado,
  type DatosDeCobro,
  type OrdenExterna,
} from '../src/integraciones/mercadopago/mercadopago.service';
import { catalogoSeed } from '../src/database/seeds/catalogo.seed';
import { configuracionSeed } from '../src/database/seeds/configuracion.seed';
import { estadosPedidoSeed } from '../src/database/seeds/estados-pedido.seed';
import { mediosPagoSeed } from '../src/database/seeds/medios-pago.seed';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';
import { agregarStockDePrueba } from './stock-de-prueba';

const CORREO_A = 'compra.pedido.a.e2e@sweetvg.test';
const CORREO_B = 'compra.pedido.b.e2e@sweetvg.test';
const CLAVE = 'Clave2026';

interface Opciones {
  cubiertas: { valor: string; precioPorKilo: number }[];
  mesaDulce: { productoId: string; nombre: string; precioUnidad: number }[];
}

const piso = (cambios: Record<string, unknown> = {}) => ({
  forma: 'Redonda',
  pesoKg: 2,
  sabor: 'Chocolate',
  relleno: 'DulceDeLeche',
  ...cambios,
});

/** Un almacenamiento en memoria: no sale a internet y permite revisar qué se guardó. */
class AlmacenamientoDePrueba {
  archivos = new Map<string, { contenido: Buffer; tipo: string }>();
  caido = false;

  guardar(ruta: string, contenido: Buffer, tipo: string): Promise<void> {
    if (this.caido) {
      return Promise.reject(
        new ErrorDeNegocio(
          'No pudimos guardar el archivo. Intentá de nuevo en unos minutos.',
          503,
          'SERVICIO_NO_DISPONIBLE',
        ),
      );
    }
    this.archivos.set(ruta, { contenido, tipo });
    return Promise.resolve();
  }

  urlFirmada(ruta: string): Promise<string> {
    // Como el real: no se puede firmar un archivo que no existe.
    if (!this.archivos.has(ruta)) return Promise.reject(new Error('no existe'));
    return Promise.resolve(
      `https://almacenamiento.example/${ruta}?token=firmado`,
    );
  }

  eliminar(rutas: string[]): Promise<void> {
    rutas.forEach((ruta) => this.archivos.delete(ruta));
    return Promise.resolve();
  }
}

/** MercadoPago simulado: no sale a internet. Cada cobro abre una orden pendiente de pago. */
class MercadoPagoDePrueba extends MercadoPagoService {
  cobros: DatosDeCobro[] = [];
  ordenes = new Map<string, OrdenExterna>();
  canceladas: string[] = [];
  caido = false;

  constructor() {
    super({
      get: () => ({
        mercadoPago: { accessToken: 'token', webhookSecret: 'secreto' },
      }),
    } as unknown as ConfigService<{ app: Configuracion }, true>);
  }

  override crearCobro(datos: DatosDeCobro): Promise<CobroCreado> {
    if (this.caido) {
      return Promise.reject(
        new ErrorDeNegocio(
          'No pudimos conectar con MercadoPago. Intentá de nuevo en unos minutos.',
          503,
          'SERVICIO_NO_DISPONIBLE',
        ),
      );
    }
    this.cobros.push(datos);
    const id = `ord-${datos.referenciaExterna}-${this.cobros.length}`;
    this.ordenes.set(id, {
      id,
      estado: 'pendiente',
      montoPagado: 0,
      referenciaExterna: datos.referenciaExterna,
    });
    return Promise.resolve({
      idOrden: id,
      urlPago: `https://mercadopago.example/checkout?order_id=${id}`,
    });
  }

  override obtenerOrden(id: string): Promise<OrdenExterna> {
    const orden = this.ordenes.get(id);
    return orden
      ? Promise.resolve(orden)
      : Promise.reject(new Error(`orden ${id} desconocida`));
  }

  override cancelarOrden(id: string): Promise<void> {
    this.canceladas.push(id);
    const orden = this.ordenes.get(id);
    if (orden) this.ordenes.set(id, { ...orden, estado: 'rechazado' });
    return Promise.resolve();
  }
}

/** Una imagen PNG mínima (la firma del formato y relleno). */
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64),
]);

/** Cómo quedó guardado un pedido, leído directo de la base. */
interface PedidoGuardado {
  estado: string;
  solicitudId: string | null;
  tipoPedido: string;
  cubierta: string | null;
  tematica: string | null;
  dedicatoria: string | null;
  imagenesReferencia: string[];
  montoTotal: string;
  montoSena: string;
  fechaLimiteSena: Date;
  pisos: number;
  reservas: number;
}

describe('Comprar una torta o una mesa dulce (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenA: string;
  let tokenB: string;
  let idA: string;
  let opciones: Opciones;
  let quitarStock: () => Promise<void>;
  const almacenamiento = new AlmacenamientoDePrueba();
  const mercadoPago = new MercadoPagoDePrueba();
  let correos: MensajeCorreo[] = [];

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "email" IN ('${CORREO_A}', '${CORREO_B}')`;
  const pedidos = `SELECT "id" FROM "pedido" WHERE "clienteId" IN (${personas})`;

  async function limpiarPedidos() {
    await dataSource.query(
      `DELETE FROM "venta" WHERE "clienteId" IN (${personas})`,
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
    await dataSource.query(`DELETE FROM "cliente" WHERE "id" IN (${personas})`);
    await dataSource.query(`DELETE FROM "persona" WHERE "id" IN (${personas})`);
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

  /** El primer día y hora que se ofrecen para un tipo de pedido. */
  async function primerRetiro(tipo: string) {
    const { body } = await http()
      .get('/api/solicitudes/horarios-retiro')
      .query({ tipo })
      .set(como(tokenA))
      .expect(200);
    const dia = body.dias.find((d: { horas: string[] }) => d.horas.length > 0);
    return { fecha: dia.fecha as string, hora: dia.horas[0] as string, body };
  }

  const estimar = (datos: Record<string, unknown>) =>
    http().post('/api/solicitudes/estimar').set(como(tokenA)).send(datos);

  /**
   * Compra lo armado, informando la seña que el cliente vio en el resumen (la que calcula el
   * servidor). Si lo armado no tiene precio todavía, se manda cualquiera: el servidor lo rechaza antes.
   */
  async function comprar(
    token: string,
    datos: Record<string, unknown>,
    estadoEsperado?: number,
  ) {
    // El precio se calcula solo con lo que lo define, como en el resumen de la tienda.
    const { tipoPedido, cubierta, pisos, items } = datos;
    const precio = await estimar({ tipoPedido, cubierta, pisos, items });
    const montoSenaInformado =
      precio.status === 200 && precio.body.senaEstimada !== null
        ? precio.body.senaEstimada
        : 1;
    const respuesta = await http()
      .post('/api/mis-pedidos')
      .set(como(token))
      .send({ montoSenaInformado, ...datos });
    // Si no responde lo esperado, se ve qué contestó el servidor.
    if (estadoEsperado !== undefined && respuesta.status !== estadoEsperado) {
      expect({ estado: respuesta.status, cuerpo: respuesta.body }).toEqual({
        estado: estadoEsperado,
      });
    }
    return respuesta;
  }

  /** Cómo quedó el pedido en la base, con sus pisos y sus insumos reservados. */
  const pedidoGuardado = async (id: string): Promise<PedidoGuardado | null> =>
    (
      await dataSource.query(
        `SELECT e."nombre" AS "estado", p."solicitudId", p."tipoPedido", p."cubierta", p."tematica",
                p."dedicatoria", p."imagenesReferencia", p."montoTotal", p."montoSena", p."fechaLimiteSena",
                (SELECT count(*)::int FROM "piso_torta" t WHERE t."pedidoId" = p."id") AS "pisos",
                (SELECT count(*)::int FROM "reserva_insumo" r WHERE r."pedidoId" = p."id") AS "reservas"
         FROM "pedido" p JOIN "estado_pedido" e ON e."id" = p."estadoId"
         WHERE p."id" = $1`,
        [id],
      )
    )[0] ?? null;

  const pedidosDelCliente = async (clienteId = idA): Promise<number> =>
    (
      await dataSource.query(
        `SELECT count(*)::int AS "cantidad" FROM "pedido" WHERE "clienteId" = $1`,
        [clienteId],
      )
    )[0].cantidad;

  type Tarifa = Record<
    | 'montoFijoCubiertaCrema'
    | 'montoFijoCubiertaPastaAzucar'
    | 'horasManoObraPorKiloCrema'
    | 'horasManoObraPorKiloPastaAzucar'
    | 'costoManoObraHora',
    number | string
  >;
  let tarifaAnterior: Tarifa;
  const fijarTarifa = (t: Tarifa) =>
    dataSource.query(
      `UPDATE "configuracion_sistema" SET "montoFijoCubiertaCrema" = $1, "montoFijoCubiertaPastaAzucar" = $2, "horasManoObraPorKiloCrema" = $3, "horasManoObraPorKiloPastaAzucar" = $4, "costoManoObraHora" = $5`,
      [
        t.montoFijoCubiertaCrema,
        t.montoFijoCubiertaPastaAzucar,
        t.horasManoObraPorKiloCrema,
        t.horasManoObraPorKiloPastaAzucar,
        t.costoManoObraHora,
      ],
    );

  const precioKilo = (cubierta: string) =>
    opciones.cubiertas.find((c) => c.valor === cubierta)!.precioPorKilo;

  /** Una torta válida para comprar; `cambios` pisa lo que haga falta. */
  async function tortaValida(cambios: Record<string, unknown> = {}) {
    const retiro = await primerRetiro('Torta');
    return {
      tipoPedido: 'Torta',
      cubierta: 'Crema',
      pisos: [piso()],
      fecha: retiro.fecha,
      hora: retiro.hora,
      tematica: 'Unicornios',
      dedicatoria: 'Feliz cumple Sofi',
      ...cambios,
    };
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AlmacenamientoService)
      .useValue(almacenamiento)
      .overrideProvider(MercadoPagoService)
      .useValue(mercadoPago)
      // Sin salir a internet: los correos se guardan para revisarlos.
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

    // Datos iniciales y de ejemplo que la compra necesita (no pisan lo existente).
    await configuracionSeed.ejecutar(dataSource);
    await mediosPagoSeed.ejecutar(dataSource);
    await estadosPedidoSeed.ejecutar(dataSource);
    await catalogoSeed.ejecutar(dataSource);
    // Comprar reserva los insumos: no se depende del stock real de la base de desarrollo.
    quitarStock = await agregarStockDePrueba(dataSource);
    // La tarifa de las cubiertas la carga el Administrador: se ponen en 0 los agregados (el precio
    // es peso × kilo) y se devuelven sus valores al terminar.
    [tarifaAnterior] = await dataSource.query(
      `SELECT "montoFijoCubiertaCrema", "montoFijoCubiertaPastaAzucar", "horasManoObraPorKiloCrema", "horasManoObraPorKiloPastaAzucar", "costoManoObraHora" FROM "configuracion_sistema"`,
    );
    await fijarTarifa({
      montoFijoCubiertaCrema: 0,
      montoFijoCubiertaPastaAzucar: 0,
      horasManoObraPorKiloCrema: 0,
      horasManoObraPorKiloPastaAzucar: 0,
      costoManoObraHora: tarifaAnterior.costoManoObraHora,
    });

    await limpiarTodo();
    const a = await crearCliente(CORREO_A, 'Ana');
    tokenA = a.token;
    idA = a.id;
    tokenB = (await crearCliente(CORREO_B, 'Beto')).token;

    const respuesta = await http()
      .get('/api/solicitudes/opciones')
      .set(como(tokenA))
      .expect(200);
    opciones = respuesta.body;
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await quitarStock();
    await fijarTarifa(tarifaAnterior);
    await app.close();
  });

  beforeEach(async () => {
    await limpiarPedidos();
    almacenamiento.archivos.clear();
    correos = [];
    almacenamiento.caido = false;
    mercadoPago.cobros = [];
    mercadoPago.ordenes.clear();
    mercadoPago.canceladas = [];
    mercadoPago.caido = false;
  });

  /** Las anticipaciones que tenga configuradas el negocio (la base es la de desarrollo). */
  const anticipaciones = async (): Promise<{
    anticipacionMinimaTortaDias: number;
    anticipacionMinimaMesaDulceDias: number;
    anticipacionMinimaTortaMesaDulceDias: number;
    anticipacionMaximaDias: number;
  }> =>
    (
      await dataSource.query(
        `SELECT "anticipacionMinimaTortaDias", "anticipacionMinimaMesaDulceDias",
                "anticipacionMinimaTortaMesaDulceDias", "anticipacionMaximaDias"
         FROM "configuracion_sistema"`,
      )
    )[0];

  describe('opciones y horarios', () => {
    it('hace falta tener sesión', async () => {
      await http().get('/api/solicitudes/opciones').expect(401);
    });

    it('ofrece las cubiertas con su precio por kilo, las formas, los sabores, los rellenos y la mesa dulce', async () => {
      const { body } = await http()
        .get('/api/solicitudes/opciones')
        .set(como(tokenA))
        .expect(200);

      expect(body.cubiertas.map((c: { valor: string }) => c.valor)).toEqual([
        'Crema',
        'PastaDeAzucar',
      ]);
      expect(body.cubiertas[0].precioPorKilo).toBeGreaterThan(0);
      expect(body.formas).toContainEqual({
        valor: 'Corazon',
        etiqueta: 'Corazón',
      });
      expect(body.sabores).toContainEqual({ valor: 'Café', etiqueta: 'Café' });
      // Sin "Otro": solo los activos con receta por kilo.
      expect(body.rellenos).toContainEqual({
        valor: 'Dulce de leche',
        etiqueta: 'Dulce de leche',
      });
      expect(
        [...body.sabores, ...body.rellenos].map(
          (o: { valor: string }) => o.valor,
        ),
      ).not.toContain('Otro');
      // El tamaño ya no se pide: el precio y las porciones salen del peso.
      expect(body).not.toHaveProperty('tamanos');
      // Los pesos se eligen de una lista: de 1 a 10 kg, de medio en medio.
      expect(body.pesosPorPiso).toHaveLength(19);
      expect(body.pesosPorPiso.slice(0, 3)).toEqual([1, 1.5, 2]);
      expect(body.pesosPorPiso.at(-1)).toBe(10);
      expect(body.mesaDulce.length).toBeGreaterThanOrEqual(6);
      expect(body.reglas).toMatchObject({
        maximoPisos: 5,
        pesoMinimoPorPisoKg: 1,
        multiploMesaDulce: 6,
        maximoImagenes: 5,
      });
      // Lo que el cliente tiene que saber antes de comprar: la seña, que no se devuelve y el plazo.
      expect(body.textos.avisoSena).toMatch(
        /seña del 50%.*El resto lo abonás al retirar/,
      );
      expect(body.textos.avisoNoReintegro).toMatch(/no se devuelve/);
      for (const tipo of ['Torta', 'MesaDulce', 'TortaConMesaDulce']) {
        expect(body.textos.plazoCancelacion[tipo]).toMatch(
          /^Podés cancelar dentro de .+ desde que pagás la seña/,
        );
      }
      expect(body.textos.terminosMesaDulce).toHaveLength(4);
      expect(body.textos.terminosMesaDulce[1]).toMatch(
        /desde que pagás la seña/,
      );
      expect(body.tipos).toContainEqual(
        expect.objectContaining({ valor: 'Torta', anticipacionDias: 4 }),
      );
    });

    it.each([
      ['Torta', 'anticipacionMinimaTortaDias'],
      ['MesaDulce', 'anticipacionMinimaMesaDulceDias'],
      ['TortaConMesaDulce', 'anticipacionMinimaTortaMesaDulceDias'],
    ] as const)(
      'para %s ofrece fechas desde su anticipación mínima y hasta la máxima, y explica por qué',
      async (tipo, columna) => {
        // Los valores son los que tenga configurados el negocio en esta base.
        const config = await anticipaciones();
        const minima = config[columna];
        const maxima = config.anticipacionMaximaDias;
        const { body } = await primerRetiro(tipo);
        const ultimo = body.dias.at(-1).fecha;

        expect(body.anticipacionDias).toBe(minima);
        expect(body.anticipacionMaximaDias).toBe(maxima);
        expect(body.dias[0].fecha >= sumarDias(fechaLocalISO(), minima)).toBe(
          true,
        );
        expect(ultimo <= sumarDias(fechaLocalISO(), maxima)).toBe(true);
        expect(body.fechaMinima).toBe(body.dias[0].fecha);
        expect(body.aclaracion).toMatch(
          new RegExp(
            `^Los días tachados no se pueden elegir\\. Un pedido de .+ se encarga con al menos ${minima} días? y hasta ${maxima} días de anticipación: podés elegir desde el `,
          ),
        );
        expect(body.fechaMaxima).toBe(
          body.dias
            .filter((d: { horas: string[] }) => d.horas.length > 0)
            .at(-1).fecha,
        );
      },
    );

    it('un tipo de pedido desconocido se señala junto al campo', async () => {
      const { body } = await http()
        .get('/api/solicitudes/horarios-retiro')
        .query({ tipo: 'Helado' })
        .set(como(tokenA))
        .expect(400);

      expect(body.errores.tipo).toHaveLength(1);
    });
  });

  describe('calcular el precio', () => {
    it('calcula peso, porciones y precio base de la torta con el precio vigente de la cubierta', async () => {
      const { body } = await estimar({
        tipoPedido: 'Torta',
        cubierta: 'PastaDeAzucar',
        pisos: [piso({ pesoKg: 2 }), piso({ pesoKg: 1.5 })],
      }).expect(200);

      expect(body.pesoTotalKg).toBe(3.5);
      expect(body.porcionesTotales).toBe(35);
      expect(body.pisos).toEqual([
        { numeroPiso: 1, porciones: 20 },
        { numeroPiso: 2, porciones: 15 },
      ]);
      expect(body.precioBaseTorta).toBe(3.5 * precioKilo('PastaDeAzucar'));
      expect(body.subtotalMesaDulce).toBeNull();
      expect(body.totalEstimado).toBe(body.precioBaseTorta);
      expect(body.senaEstimada).toBe(body.totalEstimado / 2);
      expect(body.saldoEstimado).toBe(body.totalEstimado - body.senaEstimada);
    });

    it('suma el monto fijo y la mano de obra de la cubierta que configuró el negocio', async () => {
      await fijarTarifa({
        ...tarifaAnterior,
        montoFijoCubiertaPastaAzucar: 10000,
        horasManoObraPorKiloPastaAzucar: 1,
        costoManoObraHora: 4000,
      });
      try {
        const { body } = await estimar({
          tipoPedido: 'Torta',
          cubierta: 'PastaDeAzucar',
          pisos: [piso({ pesoKg: 2 }), piso({ pesoKg: 1.5 })],
        }).expect(200);

        const base = 3.5 * precioKilo('PastaDeAzucar');
        expect(body.agregadosTorta).toEqual({
          montoFijoCubierta: 10000,
          horasManoObra: 3.5,
          manoObra: 14000,
        });
        expect(body.totalTorta).toBe(base + 10000 + 14000);
        expect(body.totalEstimado).toBe(body.totalTorta);
      } finally {
        await fijarTarifa({
          montoFijoCubiertaCrema: 0,
          montoFijoCubiertaPastaAzucar: 0,
          horasManoObraPorKiloCrema: 0,
          horasManoObraPorKiloPastaAzucar: 0,
          costoManoObraHora: tarifaAnterior.costoManoObraHora,
        });
      }
    });

    it('en una mesa dulce, media docena sale la mitad que la docena', async () => {
      const producto = opciones.mesaDulce[0];

      const { body } = await estimar({
        tipoPedido: 'MesaDulce',
        items: [{ productoId: producto.productoId, cantidad: 6 }],
      }).expect(200);

      expect(body.items).toEqual([
        {
          productoId: producto.productoId,
          nombre: producto.nombre,
          cantidad: 6,
          precioUnitario: producto.precioUnidad,
          subtotal: 6 * producto.precioUnidad,
        },
      ]);
      expect(body.subtotalMesaDulce).toBe(6 * producto.precioUnidad);
      expect(body.precioBaseTorta).toBeNull();
      expect(body.totalEstimado).toBe(body.subtotalMesaDulce);
    });

    it('una torta con mesa dulce suma las dos partes', async () => {
      const producto = opciones.mesaDulce[0];

      const { body } = await estimar({
        tipoPedido: 'TortaConMesaDulce',
        cubierta: 'Crema',
        pisos: [piso({ pesoKg: 3 })],
        items: [{ productoId: producto.productoId, cantidad: 12 }],
      }).expect(200);

      expect(body.totalEstimado).toBe(
        3 * precioKilo('Crema') + 12 * producto.precioUnidad,
      );
    });

    it('el peso mínimo por piso se señala junto al campo del piso', async () => {
      const { body } = await estimar({
        tipoPedido: 'Torta',
        cubierta: 'Crema',
        pisos: [piso(), piso({ pesoKg: 0.5 })],
      }).expect(400);

      expect(body.errores['pisos.1.pesoKg']).toEqual([
        'El peso mínimo por piso es de 1 kg.',
      ]);
    });

    it.each([
      [1.3, 'Elegí un peso de la lista.'],
      [10.5, 'Elegí un peso de la lista.'],
      [11, 'Elegí un peso de la lista.'],
      [0.5, 'El peso mínimo por piso es de 1 kg.'],
    ])(
      'un peso de %s kg que no está en la lista se rechaza',
      async (pesoKg, mensaje) => {
        const { body } = await estimar({
          tipoPedido: 'Torta',
          cubierta: 'Crema',
          pisos: [piso({ pesoKg })],
        }).expect(400);

        expect(body.errores['pisos.0.pesoKg']).toEqual([mensaje]);
      },
    );

    it.each([['forma', { forma: 'Otra' }, 'pisos.0.formaPersonalizada']])(
      'si elige "Otra" en %s y no la describe, lo señala',
      async (_nombre, cambios, campo) => {
        const { body } = await estimar({
          tipoPedido: 'Torta',
          cubierta: 'Crema',
          pisos: [piso(cambios)],
        }).expect(400);

        expect(body.errores[campo]).toHaveLength(1);
      },
    );

    it('una torta puede tener hasta 5 pisos', async () => {
      const { body } = await estimar({
        tipoPedido: 'Torta',
        cubierta: 'Crema',
        pisos: Array.from({ length: 6 }, () => piso()),
      }).expect(400);

      expect(body.errores.pisos).toEqual([
        'Una torta puede tener hasta 5 pisos.',
      ]);
    });

    it('la mesa dulce se pide en múltiplos de 6, con mínimo 6', async () => {
      const id = opciones.mesaDulce[0].productoId;

      const menor = await estimar({
        tipoPedido: 'MesaDulce',
        items: [{ productoId: id, cantidad: 3 }],
      }).expect(400);
      const noMultiplo = await estimar({
        tipoPedido: 'MesaDulce',
        items: [{ productoId: id, cantidad: 7 }],
      }).expect(400);

      expect(menor.body.errores['items.0.cantidad']).toEqual([
        'La cantidad mínima por producto es de 6 unidades.',
      ]);
      expect(noMultiplo.body.errores['items.0.cantidad']).toHaveLength(1);
    });

    it('una mesa dulce sin productos pide elegir al menos uno', async () => {
      const { body } = await estimar({
        tipoPedido: 'MesaDulce',
        items: [],
      }).expect(400);

      expect(body.errores.items).toEqual([
        'Debe seleccionar al menos un producto para agregar la mesa dulce.',
      ]);
    });

    it('un producto que no es de mesa dulce no se acepta', async () => {
      const { body } = await estimar({
        tipoPedido: 'MesaDulce',
        items: [
          { productoId: '00000000-0000-4000-8000-000000000000', cantidad: 6 },
        ],
      }).expect(422);

      expect(body.errores.items[0]).toMatch(/ya no está disponible/);
    });

    it('una torta sola no lleva mesa dulce, y una mesa dulce sola no lleva torta', async () => {
      const id = opciones.mesaDulce[0].productoId;

      const tortaConMesa = await estimar({
        tipoPedido: 'Torta',
        cubierta: 'Crema',
        pisos: [piso()],
        items: [{ productoId: id, cantidad: 6 }],
      }).expect(422);
      const mesaConTorta = await estimar({
        tipoPedido: 'MesaDulce',
        cubierta: 'Crema',
        items: [{ productoId: id, cantidad: 6 }],
      }).expect(422);

      expect(tortaConMesa.body.errores.items).toHaveLength(1);
      expect(mesaConTorta.body.errores.pisos).toHaveLength(1);
    });
  });

  describe('comprar el pedido', () => {
    it('hace falta tener sesión', async () => {
      await http().post('/api/mis-pedidos').send({}).expect(401);
    });

    it('no acepta una fecha de retiro más allá de la anticipación máxima', async () => {
      const maxima = (await anticipaciones()).anticipacionMaximaDias;
      const datos = await tortaValida({
        fecha: sumarDias(fechaLocalISO(), maxima + 1),
      });

      const { body } = await comprar(tokenA, datos, 422);

      expect(body.errores.fecha).toEqual([
        expect.stringMatching(
          new RegExp(
            `^Se puede encargar con hasta ${maxima} días de anticipación: elegí una fecha hasta el `,
          ),
        ),
      ]);
    });

    it('rechaza un piso más pesado que el de abajo o con otra forma, junto al campo de ese piso', async () => {
      const datos = await tortaValida({
        pisos: [piso({ pesoKg: 1 }), piso({ pesoKg: 2, forma: 'Cuadrada' })],
      });

      const { body } = await comprar(tokenA, datos, 422);

      expect(body.errores).toMatchObject({
        'pisos.1.pesoKg': [
          'El piso 2 no puede pesar más que el piso 1, que va abajo (1 kg).',
        ],
        'pisos.1.forma': [
          'Todos los pisos de la torta tienen que tener la misma forma.',
        ],
      });
    });

    it('mientras se arma la torta, avisa sin guardar nada si un piso pesa más que el de abajo', async () => {
      const revisar = (pisos: object[]) =>
        http()
          .post('/api/solicitudes/revisar-armado')
          .set(como(tokenA))
          .send({ pisos })
          .expect(200);

      const conProblema = await revisar([
        { forma: 'Redonda', pesoKg: 1 },
        { forma: 'Redonda', pesoKg: 2 },
        { forma: '', pesoKg: null },
      ]);
      expect(conProblema.body).toEqual({
        errores: {
          'pisos.1.pesoKg': [
            'El piso 2 no puede pesar más que el piso 1, que va abajo (1 kg).',
          ],
        },
      });

      const bien = await revisar([
        { forma: 'Redonda', pesoKg: 2 },
        { forma: 'Redonda', pesoKg: 2 },
      ]);
      expect(bien.body).toEqual({ errores: {} });
    });

    it('ya no acepta "Otro" en el sabor ni en el relleno: se elige de la lista', async () => {
      const datos = await tortaValida({
        pisos: [piso({ sabor: 'Otro', saborPersonalizado: 'Coco' })],
      });

      const { body } = await comprar(tokenA, datos, 422);

      expect(body.errores['pisos.0.sabor']).toEqual([
        'Elegí un sabor de la lista.',
      ]);
    });

    it('exige informar la seña que el cliente vio en el resumen', async () => {
      const { body } = await http()
        .post('/api/mis-pedidos')
        .set(como(tokenA))
        .send(await tortaValida())
        .expect(400);

      expect(body.errores.montoSenaInformado).toHaveLength(1);
    });

    it('aparta el pedido con sus insumos reservados y abre el cobro de la seña en MercadoPago', async () => {
      const datos = await tortaValida({
        pisos: [piso({ pesoKg: 2 }), piso({ pesoKg: 1, sabor: 'Chocolate' })],
      });
      const total = 3 * precioKilo('Crema');

      const { body } = await comprar(tokenA, datos, 201);

      expect(body).toMatchObject({ montoSena: total / 2 });
      expect(body.numeroPedido).toBeGreaterThan(0);
      expect(body.urlPago).toContain('mercadopago.example');
      expect(mercadoPago.cobros).toHaveLength(1);
      expect(mercadoPago.cobros[0].items).toEqual([
        {
          titulo: `Seña del pedido N° ${body.numeroPedido}`,
          cantidad: 1,
          precioUnitario: total / 2,
        },
      ]);
      expect(mercadoPago.cobros[0].urlRetorno).toMatch(
        new RegExp(`/pedido/${body.pedidoId}$`),
      );

      const guardado = (await pedidoGuardado(body.pedidoId))!;
      expect(guardado).toMatchObject({
        // Sin estado intermedio a la vista: el pedido existe para el cliente cuando se acredita la seña.
        estado: 'PendienteDeSena',
        solicitudId: null,
        tipoPedido: 'Torta',
        cubierta: 'Crema',
        tematica: 'Unicornios',
        dedicatoria: 'Feliz cumple Sofi',
        pisos: 2,
      });
      expect(Number(guardado.montoTotal)).toBe(total);
      expect(Number(guardado.montoSena)).toBe(total / 2);
      expect(guardado.reservas).toBeGreaterThan(0);
      // Queda apartado mientras dura la espera de un pago online.
      const [{ minutosEsperaPago }] = await dataSource.query(
        `SELECT "minutosEsperaPago" FROM "configuracion_sistema"`,
      );
      const espera = new Date(guardado.fechaLimiteSena).getTime() - Date.now();
      expect(espera).toBeGreaterThan((minutosEsperaPago - 1) * 60_000);
      expect(espera).toBeLessThanOrEqual(minutosEsperaPago * 60_000);
      // Todavía no se avisa a nadie: el aviso sale cuando se acredita la seña.
      expect(correos).toEqual([]);
    });

    it('si el precio cambió mientras armaba el pedido, no se cobra y se le pide revisar', async () => {
      const datos = await tortaValida();

      const { body } = await http()
        .post('/api/mis-pedidos')
        .set(como(tokenA))
        .send({ ...datos, montoSenaInformado: 1 })
        .expect(409);

      expect(body.erroresGenerales[0]).toMatch(/^El precio cambió/);
      expect(mercadoPago.cobros).toHaveLength(0);
      expect(await pedidosDelCliente()).toBe(0);
    });

    it('si MercadoPago no responde, no queda nada apartado y puede volver a intentar', async () => {
      mercadoPago.caido = true;

      await comprar(tokenA, await tortaValida(), 503);

      expect(await pedidosDelCliente()).toBe(0);
      mercadoPago.caido = false;
      await comprar(tokenA, await tortaValida(), 201);
    });

    it('una mesa dulce sola exige aceptar los términos', async () => {
      const retiro = await primerRetiro('MesaDulce');
      const producto = opciones.mesaDulce[1];
      const datos = {
        tipoPedido: 'MesaDulce',
        items: [{ productoId: producto.productoId, cantidad: 12 }],
        fecha: retiro.fecha,
        hora: retiro.hora,
      };

      const sinTerminos = await comprar(tokenA, datos, 422);
      expect(sinTerminos.body.errores.aceptaTerminos).toHaveLength(1);

      const { body } = await comprar(
        tokenA,
        {
          ...datos,
          aceptaTerminos: true,
        },
        201,
      );
      expect(body.montoSena).toBe((12 * producto.precioUnidad) / 2);
      expect(await pedidoGuardado(body.pedidoId)).toMatchObject({
        tipoPedido: 'MesaDulce',
        cubierta: null,
        pisos: 0,
      });
    });

    it('una torta con mesa dulce suma las dos partes', async () => {
      const retiro = await primerRetiro('TortaConMesaDulce');
      const producto = opciones.mesaDulce[0];

      const { body } = await comprar(
        tokenA,
        {
          tipoPedido: 'TortaConMesaDulce',
          cubierta: 'PastaDeAzucar',
          pisos: [piso({ pesoKg: 4 })],
          items: [{ productoId: producto.productoId, cantidad: 6 }],
          fecha: retiro.fecha,
          hora: retiro.hora,
        },
        201,
      );

      const guardado = (await pedidoGuardado(body.pedidoId))!;
      expect(guardado.tipoPedido).toBe('TortaConMesaDulce');
      expect(Number(guardado.montoTotal)).toBe(
        4 * precioKilo('PastaDeAzucar') + 6 * producto.precioUnidad,
      );
    });

    it('rechaza una fecha que no cumple la anticipación mínima, junto al campo', async () => {
      const mañana = sumarDias(fechaLocalISO(), 1);

      const { body } = await comprar(
        tokenA,
        await tortaValida({ fecha: mañana }),
        422,
      );

      expect(body.errores.fecha[0]).toMatch(/tiempo mínimo de anticipación/);
    });

    it('rechaza una hora fuera del horario de atención', async () => {
      const { body } = await comprar(
        tokenA,
        await tortaValida({ hora: '23:30' }),
        422,
      );

      expect(body.errores.hora).toHaveLength(1);
    });

    it('rechaza un día en que no se atiende (domingo)', async () => {
      let domingo = sumarDias(fechaLocalISO(), 10);
      while (new Date(`${domingo}T12:00:00Z`).getUTCDay() !== 0) {
        domingo = sumarDias(domingo, 1);
      }

      const { body } = await comprar(
        tokenA,
        await tortaValida({ fecha: domingo }),
        422,
      );

      expect(body.errores.fecha).toHaveLength(1);
    });

    it('con un pedido ya señado en curso, no deja comprar otro', async () => {
      const { body: primero } = await comprar(tokenA, await tortaValida(), 201);
      await dataSource.query(
        `UPDATE "pedido" SET "estadoId" = (SELECT "id" FROM "estado_pedido" WHERE "nombre" = 'Senado') WHERE "id" = $1`,
        [primero.pedidoId],
      );

      const { body } = await comprar(tokenA, await tortaValida(), 409);

      expect(body.erroresGenerales[0]).toMatch(/pedido personalizado en curso/);
    });

    it('si dejó una compra sin pagar, la nueva la reemplaza y se cierra el cobro anterior', async () => {
      const { body: primera } = await comprar(tokenA, await tortaValida(), 201);
      const ordenAnterior = [...mercadoPago.ordenes.keys()][0];

      const { body: segunda } = await comprar(
        tokenA,
        await tortaValida({ tematica: 'Dinosaurios' }),
        201,
      );

      expect(await pedidoGuardado(primera.pedidoId)).toBeNull();
      expect(await pedidoGuardado(segunda.pedidoId)).toMatchObject({
        tematica: 'Dinosaurios',
      });
      expect(mercadoPago.canceladas).toContain(ordenAnterior);
    });

    it('dos compras a la vez no dejan dos pedidos', async () => {
      const datos = await tortaValida();

      const respuestas = await Promise.all([
        comprar(tokenA, datos),
        comprar(tokenA, datos),
      ]);

      // Según cómo se crucen, la segunda se rechaza o reemplaza a la primera: nunca quedan dos.
      expect(respuestas.some((r) => r.status === 201)).toBe(true);
      for (const r of respuestas) expect([201, 409]).toContain(r.status);
      expect(await pedidosDelCliente()).toBe(1);
    });

    it('rechaza imágenes que no son del cliente', async () => {
      const { body } = await comprar(
        tokenA,
        await tortaValida({
          imagenes: [`solicitudes/${tokenB.slice(0, 8)}/otra.png`],
        }),
        422,
      );

      expect(body.errores.imagenes).toHaveLength(1);
    });

    it('acepta como máximo 5 imágenes', async () => {
      const imagenes = Array.from(
        { length: 6 },
        (_, i) => `solicitudes/${idA}/foto-${i}.png`,
      );

      const { body } = await comprar(
        tokenA,
        await tortaValida({ imagenes }),
        400,
      );

      expect(body.errores.imagenes).toEqual([
        'Podés adjuntar hasta 5 imágenes.',
      ]);
    });

    it('guarda las imágenes del propio cliente', async () => {
      const imagenes = [
        `solicitudes/${idA}/foto-1.png`,
        `solicitudes/${idA}/foto-2.jpg`,
      ];

      const { body } = await comprar(
        tokenA,
        await tortaValida({ imagenes }),
        201,
      );

      expect((await pedidoGuardado(body.pedidoId))!.imagenesReferencia).toEqual(
        imagenes,
      );
    });
  });

  describe('Mis Pedidos', () => {
    const misPedidos = (token = tokenA, orden?: string, sentido?: string) =>
      http()
        .get('/api/mis-pedidos')
        .query({ ...(orden ? { orden } : {}), ...(sentido ? { sentido } : {}) })
        .set(como(token));

    /** Una compra online ya registrada, con el estado, el retiro y la fecha de compra que se indiquen. */
    const crearCompra = (
      estado: string,
      retiro: string,
      clienteId = idA,
      monto = 6000,
      compradaEl: string | null = null,
    ) =>
      dataSource.query(
        `INSERT INTO "venta" ("fechaHora", "montoTotal", "canalOrigen", "estado", "fechaHoraRetiro", "clienteId")
         VALUES (COALESCE($5::timestamptz, now()), $1, 'Online', $2, $3, $4)`,
        [monto, estado, retiro, clienteId, compradaEl],
      );

    it('hace falta tener sesión', async () => {
      await http().get('/api/mis-pedidos').expect(401);
    });

    it('sin pedidos ni compras, la lista está vacía', async () => {
      const { body } = await misPedidos().expect(200);

      expect(body).toEqual([]);
    });

    it('una compra cuya seña todavía no se pagó no figura: el pedido aparece al acreditarse la seña', async () => {
      await comprar(tokenA, await tortaValida(), 201);

      const { body } = await misPedidos().expect(200);

      expect(body).toEqual([]);
    });

    it('una compra pagada que no se retiró figura con lo abonado y cuándo retirarla; la ya retirada no', async () => {
      await crearCompra('PagadoPendienteDeRetiro', '2030-03-04T15:00:00Z');
      await crearCompra('Retirada', '2030-03-01T15:00:00Z');
      await crearCompra('PendienteDePago', '2030-03-02T15:00:00Z');

      const { body } = await misPedidos().expect(200);

      expect(body).toHaveLength(1);
      expect(body[0]).toMatchObject({
        tipo: 'Compra',
        tipoEtiqueta: 'Compra estándar',
        estado: 'PagadoPendienteDeRetiro',
        estadoEtiqueta: 'Pagada, pendiente de retiro',
        montoTotal: 6000,
        montoAbonado: 6000,
      });
      expect(body[0].mensaje).toMatch(/^Retirala en el local el/);
    });

    it('ordena por fecha de compra o por fecha de retiro, lo más reciente primero', async () => {
      // Comprada antes pero se retira después, y al revés: los dos órdenes no coinciden.
      await crearCompra(
        'PagadoPendienteDeRetiro',
        '2030-06-10T15:00:00Z',
        idA,
        6000,
        '2026-01-05T12:00:00Z',
      );
      await crearCompra(
        'PagadoPendienteDeRetiro',
        '2030-01-10T15:00:00Z',
        idA,
        6000,
        '2026-03-01T12:00:00Z',
      );
      const retiros = (filas: { fechaRetiro: string }[]) =>
        filas.map((f) => f.fechaRetiro.slice(0, 7));

      const porCompra = await misPedidos().expect(200);
      expect(retiros(porCompra.body)).toEqual(['2030-01', '2030-06']);

      const porRetiro = await misPedidos(tokenA, 'retiro').expect(200);
      expect(retiros(porRetiro.body)).toEqual(['2030-06', '2030-01']);

      const primeroLoMasAntiguo = await misPedidos(
        tokenA,
        'compra',
        'antiguo',
      ).expect(200);
      expect(retiros(primeroLoMasAntiguo.body)).toEqual(['2030-06', '2030-01']);
      await misPedidos(tokenA, 'compra', 'cualquiera').expect(400);
    });

    it('un orden que no existe se señala junto al campo', async () => {
      const { body } = await misPedidos(tokenA, 'precio').expect(400);

      expect(body.errores.orden).toEqual([
        'Elegí cómo ordenar: por fecha de compra o por fecha de retiro.',
      ]);
    });

    it('cada cliente ve solo lo suyo', async () => {
      await comprar(tokenA, await tortaValida(), 201);
      await crearCompra('PagadoPendienteDeRetiro', '2030-03-04T15:00:00Z');

      const { body } = await misPedidos(tokenB).expect(200);

      expect(body).toEqual([]);
    });
  });

  describe('imágenes de referencia', () => {
    const subir = (
      contenido: Buffer | null,
      nombre = 'referencia.png',
      token = tokenA,
    ) => {
      const pedido = http().post('/api/solicitudes/imagenes').set(como(token));
      return contenido
        ? pedido.attach('imagen', contenido, { filename: nombre })
        : pedido;
    };

    it('hace falta tener sesión', async () => {
      await http().post('/api/solicitudes/imagenes').expect(401);
    });

    it('guarda una imagen válida en la carpeta del cliente y devuelve una dirección para verla', async () => {
      const { body } = await subir(PNG).expect(201);

      expect(body.ruta).toMatch(
        new RegExp(`^solicitudes/${idA}/[0-9a-f-]{36}[.]png$`),
      );
      expect(body.url).toContain(body.ruta);
      expect(almacenamiento.archivos.get(body.ruta)).toMatchObject({
        tipo: 'image/png',
      });
    });

    it('el nombre del archivo que trae el cliente no se usa: el servidor elige el suyo', async () => {
      const { body } = await subir(PNG, '../../etc/passwd.png').expect(201);

      expect(body.ruta).not.toContain('passwd');
      expect(body.ruta.startsWith(`solicitudes/${idA}/`)).toBe(true);
    });

    it('el formato se verifica por el contenido: un texto renombrado como .png no pasa', async () => {
      const { body } = await subir(
        Buffer.from('no soy una imagen'),
        'foto.png',
      ).expect(422);

      expect(body.errores.imagen).toEqual([
        'Solo se aceptan imágenes en formato JPG, PNG o WebP.',
      ]);
      expect(almacenamiento.archivos.size).toBe(0);
    });

    it('una imagen de más de 5 MB se rechaza junto al campo', async () => {
      const pesada = Buffer.concat([PNG, Buffer.alloc(6 * 1024 * 1024)]);

      const { body } = await subir(pesada).expect(422);

      expect(body.errores.imagen).toEqual([
        'La imagen supera los 5 MB. Elegí una más liviana.',
      ]);
      expect(almacenamiento.archivos.size).toBe(0);
    });

    it('un archivo enorme (más de 10 MB) se corta con un mensaje claro', async () => {
      const enorme = Buffer.concat([PNG, Buffer.alloc(11 * 1024 * 1024)]);

      const { body } = await subir(enorme).expect(413);

      expect(body.erroresGenerales[0]).toMatch(/demasiado grande/);
    });

    it('sin archivo, pide elegir una imagen', async () => {
      const { body } = await subir(null).expect(422);

      expect(body.errores.imagen).toEqual(['Elegí una imagen para adjuntar.']);
    });

    it('si el almacenamiento no responde, avisa sin dar detalles técnicos', async () => {
      almacenamiento.caido = true;

      const { body } = await subir(PNG).expect(503);

      expect(body.erroresGenerales).toEqual([
        'No pudimos guardar el archivo. Intentá de nuevo en unos minutos.',
      ]);
    });

    it('la imagen subida queda en el pedido comprado', async () => {
      const { body: imagen } = await subir(PNG).expect(201);

      const { body } = await comprar(
        tokenA,
        await tortaValida({ imagenes: [imagen.ruta] }),
        201,
      );

      expect((await pedidoGuardado(body.pedidoId))!.imagenesReferencia).toEqual(
        [imagen.ruta],
      );
    });
  });
});
