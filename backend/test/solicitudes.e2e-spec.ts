import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { ErrorDeNegocio } from '../src/common/errores/excepciones';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { fechaLocalISO, sumarDias } from '../src/common/utils/fechas';
import {
  CorreoService,
  type MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import { VencimientoDeSolicitudesService } from '../src/modules/pedidos-produccion/solicitudes-negocio/vencimiento-solicitudes.service';
import { AlmacenamientoService } from '../src/integraciones/almacenamiento/almacenamiento.service';
import { catalogoSeed } from '../src/database/seeds/catalogo.seed';
import { configuracionSeed } from '../src/database/seeds/configuracion.seed';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const CORREO_A = 'solicitud.a.e2e@sweetvg.test';
const CORREO_B = 'solicitud.b.e2e@sweetvg.test';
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

/** Una imagen PNG mínima (la firma del formato y relleno). */
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64),
]);

describe('Solicitudes de torta y mesa dulce (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenA: string;
  let tokenB: string;
  let idA: string;
  let opciones: Opciones;
  const almacenamiento = new AlmacenamientoDePrueba();
  let correos: MensajeCorreo[] = [];

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "email" IN ('${CORREO_A}', '${CORREO_B}')`;

  async function limpiarSolicitudes() {
    await dataSource.query(
      `DELETE FROM "venta" WHERE "clienteId" IN (${personas})`,
    );
    await dataSource.query(
      `DELETE FROM "solicitud_pedido_online" WHERE "clienteId" IN (${personas})`,
    );
  }

  async function limpiarTodo() {
    await limpiarSolicitudes();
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
      .save({ nombre, apellido: 'Solicitud', telefono: null, email });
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

  const crear = (token: string, datos: Record<string, unknown>) =>
    http().post('/api/solicitudes').set(como(token)).send(datos);

  const estimar = (datos: Record<string, unknown>) =>
    http().post('/api/solicitudes/estimar').set(como(tokenA)).send(datos);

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

  /** Una solicitud de torta válida; `cambios` pisa lo que haga falta. */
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

    // Datos iniciales y de ejemplo que la solicitud necesita (no pisan lo existente).
    await configuracionSeed.ejecutar(dataSource);
    await catalogoSeed.ejecutar(dataSource);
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
    await fijarTarifa(tarifaAnterior);
    await app.close();
  });

  beforeEach(async () => {
    await limpiarSolicitudes();
    almacenamiento.archivos.clear();
    correos = [];
    almacenamiento.caido = false;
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

  /** Los correos de los Administradores activos, que reciben los avisos del negocio. */
  const administradoresActivos = async (): Promise<string[]> =>
    (
      await dataSource.query(
        `SELECT p."email" FROM "usuario" u
         JOIN "rol" r ON r."id" = u."rolId" AND r."nombre" = 'Administrador'
         JOIN "persona" p ON p."id" = u."personaId"
         WHERE u."activo" = true AND p."email" IS NOT NULL`,
      )
    ).map((fila: { email: string }) => fila.email);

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
      expect(body.textos.avisoTorta).toMatch(/precio estimado.*seña del 50%/);
      expect(body.textos.avisoMesaDulce).toMatch(/seña del 50%/);
      expect(body.textos.terminosMesaDulce).toHaveLength(4);
      expect(body.textos.terminosMesaDulce[1]).toMatch(
        /4 días desde que se acredita/,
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

  describe('estimar el precio', () => {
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

  describe('enviar la solicitud', () => {
    it('no acepta una fecha de retiro más allá de la anticipación máxima', async () => {
      const maxima = (await anticipaciones()).anticipacionMaximaDias;
      const datos = await tortaValida({
        fecha: sumarDias(fechaLocalISO(), maxima + 1),
      });

      const { body } = await crear(tokenA, datos).expect(422);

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

      const { body } = await crear(tokenA, datos).expect(422);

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

      const { body } = await crear(tokenA, datos).expect(422);

      expect(body.errores['pisos.0.sabor']).toEqual([
        'Elegí un sabor de la lista.',
      ]);
    });

    it('registra una solicitud pendiente, con su número, su plazo de respuesta y el precio estimado', async () => {
      const datos = await tortaValida({
        pisos: [piso({ pesoKg: 2 }), piso({ pesoKg: 1, sabor: 'Chocolate' })],
      });

      const { body } = await crear(tokenA, datos).expect(201);

      expect(body).toMatchObject({
        estado: 'Pendiente',
        tipoPedido: 'Torta',
        tipoPedidoEtiqueta: 'Torta personalizada',
        cubierta: 'Crema',
        tematica: 'Unicornios',
        dedicatoria: 'Feliz cumple Sofi',
        cantidadImagenes: 0,
      });
      expect(body.numeroSolicitud).toBeGreaterThan(0);
      expect(body.pisos[1]).toMatchObject({
        numeroPiso: 2,
        sabor: 'Chocolate',
        porciones: 10,
      });
      expect(body.estimacion.pesoTotalKg).toBe(3);
      expect(body.estimacion.totalEstimado).toBe(3 * precioKilo('Crema'));
      // El negocio tiene 2 días corridos para responder (el valor por defecto).
      const dias =
        (new Date(body.fechaLimiteRespuesta).getTime() -
          new Date(body.fechaSolicitud).getTime()) /
        86_400_000;
      expect(dias).toBe(2);

      const guardadas = await dataSource.query(
        `SELECT s."estado", (SELECT count(*)::int FROM "piso_torta" p WHERE p."solicitudId" = s."id") AS pisos
         FROM "solicitud_pedido_online" s WHERE s."clienteId" = $1`,
        [idA],
      );
      expect(guardadas).toEqual([{ estado: 'Pendiente', pisos: 2 }]);
    });

    it('avisa por correo a cada Administrador activo, con el plazo para responder y el enlace al panel', async () => {
      const { body } = await crear(tokenA, await tortaValida()).expect(201);

      const administradores = await administradoresActivos();
      expect(administradores.length).toBeGreaterThan(0);
      for (const email of administradores) {
        const aviso = correos.filter((c) => c.para === email);
        expect(aviso).toHaveLength(1);
        expect(aviso[0].asunto).toBe(
          `Nueva solicitud N° ${body.numeroSolicitud}: Torta personalizada para Ana Solicitud`,
        );
        expect(aviso[0].texto).toContain('envió una solicitud nueva');
        expect(aviso[0].texto).toContain('hasta el');
        expect(aviso[0].texto).toContain(`/panel/solicitudes/${body.id}`);
      }
      // Al cliente no le llega nada: ve su solicitud en Mis Pedidos.
      expect(correos.filter((c) => c.para === CORREO_A)).toEqual([]);
    });

    it('una mesa dulce sola exige aceptar los términos y se retira con 30 días de anticipación', async () => {
      const retiro = await primerRetiro('MesaDulce');
      const producto = opciones.mesaDulce[1];
      const datos = {
        tipoPedido: 'MesaDulce',
        items: [{ productoId: producto.productoId, cantidad: 12 }],
        fecha: retiro.fecha,
        hora: retiro.hora,
      };

      const sinTerminos = await crear(tokenA, datos).expect(422);
      expect(sinTerminos.body.errores.aceptaTerminos).toHaveLength(1);

      const { body } = await crear(tokenA, {
        ...datos,
        aceptaTerminos: true,
      }).expect(201);
      expect(body).toMatchObject({
        estado: 'Pendiente',
        tipoPedido: 'MesaDulce',
        cubierta: null,
        pisos: [],
      });
      expect(body.estimacion.subtotalMesaDulce).toBe(
        12 * producto.precioUnidad,
      );
      expect(body.estimacion.senaEstimada).toBe(
        body.estimacion.totalEstimado / 2,
      );
    });

    it('una torta con mesa dulce se retira con 60 días de anticipación', async () => {
      const retiro = await primerRetiro('TortaConMesaDulce');

      const { body } = await crear(tokenA, {
        tipoPedido: 'TortaConMesaDulce',
        cubierta: 'PastaDeAzucar',
        pisos: [piso({ pesoKg: 4 })],
        items: [{ productoId: opciones.mesaDulce[0].productoId, cantidad: 6 }],
        fecha: retiro.fecha,
        hora: retiro.hora,
      }).expect(201);

      expect(body.tipoPedido).toBe('TortaConMesaDulce');
      expect(body.estimacion.precioBaseTorta).toBe(
        4 * precioKilo('PastaDeAzucar'),
      );
    });

    it('rechaza una fecha que no cumple la anticipación mínima, junto al campo', async () => {
      const mañana = sumarDias(fechaLocalISO(), 1);

      const { body } = await crear(
        tokenA,
        await tortaValida({ fecha: mañana }),
      ).expect(422);

      expect(body.errores.fecha[0]).toMatch(/tiempo mínimo de anticipación/);
    });

    it('rechaza una hora fuera del horario de atención', async () => {
      const { body } = await crear(
        tokenA,
        await tortaValida({ hora: '23:30' }),
      ).expect(422);

      expect(body.errores.hora).toHaveLength(1);
    });

    it('rechaza un día en que no se atiende (domingo)', async () => {
      let domingo = sumarDias(fechaLocalISO(), 10);
      while (new Date(`${domingo}T12:00:00Z`).getUTCDay() !== 0) {
        domingo = sumarDias(domingo, 1);
      }

      const { body } = await crear(
        tokenA,
        await tortaValida({ fecha: domingo }),
      ).expect(422);

      expect(body.errores.fecha).toHaveLength(1);
    });

    it('con una solicitud en curso, no deja enviar otra', async () => {
      await crear(tokenA, await tortaValida()).expect(201);

      const { body } = await crear(tokenA, await tortaValida()).expect(409);

      expect(body.erroresGenerales[0]).toMatch(/pedido personalizado en curso/);
    });

    it('dos envíos a la vez no pasan el límite', async () => {
      const datos = await tortaValida();

      const respuestas = await Promise.all([
        crear(tokenA, datos),
        crear(tokenA, datos),
      ]);

      expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        201, 409,
      ]);
    });

    it('rechaza imágenes que no son del cliente', async () => {
      const { body } = await crear(
        tokenA,
        await tortaValida({
          imagenes: [`solicitudes/${tokenB.slice(0, 8)}/otra.png`],
        }),
      ).expect(422);

      expect(body.errores.imagenes).toHaveLength(1);
    });

    it('acepta como máximo 5 imágenes', async () => {
      const imagenes = Array.from(
        { length: 6 },
        (_, i) => `solicitudes/${idA}/foto-${i}.png`,
      );

      const { body } = await crear(
        tokenA,
        await tortaValida({ imagenes }),
      ).expect(400);

      expect(body.errores.imagenes).toEqual([
        'Podés adjuntar hasta 5 imágenes.',
      ]);
    });

    it('guarda las imágenes del propio cliente', async () => {
      const imagenes = [
        `solicitudes/${idA}/foto-1.png`,
        `solicitudes/${idA}/foto-2.jpg`,
      ];

      const { body } = await crear(
        tokenA,
        await tortaValida({ imagenes }),
      ).expect(201);

      expect(body.cantidadImagenes).toBe(2);
    });
  });

  describe('vencimiento de solicitudes sin respuesta', () => {
    const vencer = () =>
      app.get(VencimientoDeSolicitudesService).vencerSolicitudesSinRespuesta();

    /** Hace que el plazo de respuesta de la solicitud ya haya pasado (o no). */
    const ponerPlazo = (id: string, intervalo: string) =>
      dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "fechaLimiteRespuesta" = now() + $2::interval WHERE "id" = $1`,
        [id, intervalo],
      );

    const estadoDe = async (id: string) =>
      (
        await dataSource.query(
          `SELECT "estado" FROM "solicitud_pedido_online" WHERE "id" = $1`,
          [id],
        )
      )[0].estado;

    it('una solicitud pendiente con el plazo vencido pasa a "Vencida" y se lo ve en Mis Pedidos', async () => {
      const { body: creada } = await crear(tokenA, await tortaValida()).expect(
        201,
      );
      await ponerPlazo(creada.id, '-1 minute');

      const cantidad = await vencer();

      expect(cantidad).toBeGreaterThanOrEqual(1);
      expect(await estadoDe(creada.id)).toBe('Vencida');
      const { body } = await http()
        .get('/api/mis-pedidos')
        .set(como(tokenA))
        .expect(200);
      expect(body[0]).toMatchObject({
        estado: 'Vencida',
        mensaje: expect.stringContaining('No pudimos responderla a tiempo'),
      });
    });

    it('le avisa al cliente por correo y al Administrador con un solo correo por cuenta', async () => {
      const { body: creada } = await crear(tokenA, await tortaValida()).expect(
        201,
      );
      await ponerPlazo(creada.id, '-1 minute');

      await vencer();

      const alCliente = correos.filter((c) => c.para === CORREO_A);
      expect(alCliente).toHaveLength(1);
      expect(alCliente[0].asunto).toContain(`N° ${creada.numeroSolicitud}`);
      expect(alCliente[0].texto).toContain('/mis-pedidos');
      for (const email of await administradoresActivos()) {
        // Además del aviso de la solicitud nueva, uno solo por las vencidas.
        const alAdministrador = correos.filter(
          (c) => c.para === email && c.asunto.includes('venci'),
        );
        expect(alAdministrador).toHaveLength(1);
        expect(alAdministrador[0].texto).toContain(
          `N° ${creada.numeroSolicitud}`,
        );
      }
    });

    it('si el proceso corre otra vez, no vuelve a avisar por la misma solicitud', async () => {
      const { body: creada } = await crear(tokenA, await tortaValida()).expect(
        201,
      );
      await ponerPlazo(creada.id, '-1 minute');
      await vencer();
      correos = [];

      await vencer();

      expect(correos.filter((c) => c.para === CORREO_A)).toEqual([]);
    });

    it('una solicitud que todavía está en plazo no se toca', async () => {
      const { body: creada } = await crear(tokenA, await tortaValida()).expect(
        201,
      );

      await vencer();

      expect(await estadoDe(creada.id)).toBe('Pendiente');
      expect(correos.filter((c) => c.para === CORREO_A)).toEqual([]);
    });

    it('una solicitud ya respondida (confirmada o rechazada) no se vence aunque haya pasado el plazo', async () => {
      for (const estado of ['Confirmada', 'Rechazada']) {
        await limpiarSolicitudes();
        const { body: creada } = await crear(
          tokenA,
          await tortaValida(),
        ).expect(201);
        await dataSource.query(
          `UPDATE "solicitud_pedido_online" SET "estado" = $2 WHERE "id" = $1`,
          [creada.id, estado],
        );
        await ponerPlazo(creada.id, '-1 day');

        await vencer();

        expect(await estadoDe(creada.id)).toBe(estado);
      }
    });
  });

  describe('reenviar una solicitud vencida', () => {
    /** Una solicitud de torta que ya venció sin respuesta. */
    async function crearVencida(cambios: Record<string, unknown> = {}) {
      const { body } = await crear(tokenA, await tortaValida(cambios)).expect(
        201,
      );
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "estado" = 'Vencida' WHERE "id" = $1`,
        [body.id],
      );
      return body;
    }

    const borrador = (id: string, token = tokenA) =>
      http().get(`/api/solicitudes/${id}/borrador-reenvio`).set(como(token));

    const reenviar = (
      id: string,
      datos: Record<string, unknown>,
      token = tokenA,
    ) =>
      http()
        .post(`/api/solicitudes/${id}/reenviar`)
        .set(como(token))
        .send(datos);

    /** Lo que mandaría el formulario con los datos del borrador sin tocar nada. */
    const datosDelBorrador = (b: any) => ({
      tipoPedido: b.tipoPedido,
      cubierta: b.cubierta ?? undefined,
      pisos: b.pisos.length ? b.pisos : undefined,
      items: b.items.length ? b.items : undefined,
      fecha: b.fecha,
      hora: b.hora,
      tematica: b.tematica ?? undefined,
      dedicatoria: b.dedicatoria ?? undefined,
      imagenes: b.imagenes.map((i: { ruta: string }) => i.ruta),
      aceptaTerminos: b.tipoPedido === 'MesaDulce' ? true : undefined,
    });

    it('una solicitud vencida se puede reenviar, y se ve en el listado y en el detalle', async () => {
      const vencida = await crearVencida();

      const lista = await http()
        .get('/api/solicitudes')
        .set(como(tokenA))
        .expect(200);
      const detalle = await http()
        .get(`/api/solicitudes/${vencida.id}`)
        .set(como(tokenA))
        .expect(200);

      expect(lista.body[0]).toMatchObject({
        estado: 'Vencida',
        puedeReenviar: true,
        reenviadaComo: null,
      });
      expect(detalle.body).toMatchObject({ puedeReenviar: true });
    });

    it('el borrador trae los mismos datos de la solicitud, con el día y la hora de retiro si todavía sirven', async () => {
      const vencida = await crearVencida({
        pisos: [piso({ pesoKg: 2.5, sabor: 'Chocolate' }), piso({ pesoKg: 1 })],
      });

      const { body } = await borrador(vencida.id).expect(200);

      expect(body).toMatchObject({
        solicitudOriginalId: vencida.id,
        tipoPedido: 'Torta',
        cubierta: 'Crema',
        tematica: 'Unicornios',
        dedicatoria: 'Feliz cumple Sofi',
        avisos: [],
      });
      expect(body.pisos).toHaveLength(2);
      expect(body.pisos[0]).toMatchObject({
        forma: 'Redonda',
        pesoKg: 2.5,
        sabor: 'Chocolate',
        relleno: 'Dulce de leche',
      });
      expect(body.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(body.hora).toMatch(/^\d{2}:\d{2}$/);
    });

    it('si el día de retiro de antes ya no cumple la anticipación, lo deja vacío y lo avisa', async () => {
      const vencida = await crearVencida();
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "fechaRetiroSolicitada" = now() + interval '1 day' WHERE "id" = $1`,
        [vencida.id],
      );

      const { body } = await borrador(vencida.id).expect(200);

      expect(body.fecha).toBeNull();
      expect(body.hora).toBeNull();
      expect(body.avisos).toContain(
        'El día y la hora de retiro que habías elegido ya no están disponibles. Elegí una fecha nueva.',
      );
    });

    it('un producto de mesa dulce que ya no está disponible se quita y se avisa cuál', async () => {
      const retiro = await primerRetiro('MesaDulce');
      const [a, b] = opciones.mesaDulce;
      const { body: creada } = await crear(tokenA, {
        tipoPedido: 'MesaDulce',
        items: [
          { productoId: a.productoId, cantidad: 6 },
          { productoId: b.productoId, cantidad: 12 },
        ],
        fecha: retiro.fecha,
        hora: retiro.hora,
        aceptaTerminos: true,
      }).expect(201);
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "estado" = 'Vencida' WHERE "id" = $1`,
        [creada.id],
      );
      await dataSource.query(
        `UPDATE "producto" SET "activo" = false WHERE "id" = $1`,
        [a.productoId],
      );

      try {
        const { body } = await borrador(creada.id).expect(200);

        expect(body.items).toEqual([
          { productoId: b.productoId, cantidad: 12 },
        ]);
        expect(body.avisos).toContain(
          `Quitamos ${a.nombre} porque ya no está disponible.`,
        );
      } finally {
        await dataSource.query(
          `UPDATE "producto" SET "activo" = true WHERE "id" = $1`,
          [a.productoId],
        );
      }
    });

    it('si una imagen de referencia ya no existe, no la trae y lo avisa', async () => {
      const subida = await http()
        .post('/api/solicitudes/imagenes')
        .set(como(tokenA))
        .attach('imagen', PNG, { filename: 'a.png' })
        .expect(201);
      const vencida = await crearVencida({
        imagenes: [subida.body.ruta, `solicitudes/${idA}/ya-no-existe.png`],
      });

      const { body } = await borrador(vencida.id).expect(200);

      expect(body.imagenes.map((i: { ruta: string }) => i.ruta)).toEqual([
        subida.body.ruta,
      ]);
      expect(body.avisos).toContain(
        'Algunas imágenes de referencia ya no están disponibles. Podés volver a adjuntarlas.',
      );
    });

    it('un peso que no está en la lista de hoy se pide de nuevo', async () => {
      const vencida = await crearVencida();
      await dataSource.query(
        `UPDATE "piso_torta" SET "pesoKg" = 2.25 WHERE "solicitudId" = $1`,
        [vencida.id],
      );

      const { body } = await borrador(vencida.id).expect(200);

      expect(body.pisos[0]).toMatchObject({ pesoKg: null });
      expect(body.pisos[0]).not.toHaveProperty('tamano');
      expect(body.avisos).toContain('Elegí de nuevo el peso de los pisos.');
    });

    it('se reenvía: queda una solicitud nueva pendiente, vinculada, y la vencida ya no se puede reenviar', async () => {
      const vencida = await crearVencida();
      const { body: b } = await borrador(vencida.id).expect(200);

      const { body: nueva } = await reenviar(
        vencida.id,
        datosDelBorrador(b),
      ).expect(201);

      expect(nueva).toMatchObject({
        estado: 'Pendiente',
        tipoPedido: 'Torta',
        puedeReenviar: false,
      });
      expect(nueva.id).not.toBe(vencida.id);
      const original = await http()
        .get(`/api/solicitudes/${vencida.id}`)
        .set(como(tokenA))
        .expect(200);
      expect(original.body).toMatchObject({
        estado: 'Vencida',
        puedeReenviar: false,
        reenviadaComo: { id: nueva.id, numero: nueva.numeroSolicitud },
      });
      const { body: pedidos } = await http()
        .get('/api/mis-pedidos')
        .set(como(tokenA))
        .expect(200);
      const fila = pedidos.find((p: { id: string }) => p.id === vencida.id);
      expect(fila).toMatchObject({
        puedeReenviar: false,
        reenviadaComo: { id: nueva.id, numero: nueva.numeroSolicitud },
      });
      expect(fila.mensaje).toContain(`solicitud N° ${nueva.numeroSolicitud}`);
    });

    it('al reenviarla también avisa a los Administradores, aclarando que es un reenvío', async () => {
      const vencida = await crearVencida();
      const { body: b } = await borrador(vencida.id).expect(200);
      correos = [];

      const { body: nueva } = await reenviar(
        vencida.id,
        datosDelBorrador(b),
      ).expect(201);

      for (const email of await administradoresActivos()) {
        const aviso = correos.filter((c) => c.para === email);
        expect(aviso).toHaveLength(1);
        expect(aviso[0].asunto).toContain(`N° ${nueva.numeroSolicitud}`);
        expect(aviso[0].texto).toContain(
          'reenvió una solicitud que había vencido',
        );
      }
    });

    it('lo que el cliente corrige en el formulario es lo que se guarda', async () => {
      const vencida = await crearVencida();
      const { body: b } = await borrador(vencida.id).expect(200);

      const { body: nueva } = await reenviar(vencida.id, {
        ...datosDelBorrador(b),
        pisos: [{ ...b.pisos[0], pesoKg: 4, relleno: 'Nutella' }],
        tematica: 'Dinosaurios',
      }).expect(201);

      expect(nueva.tematica).toBe('Dinosaurios');
      expect(nueva.pisos[0]).toMatchObject({ pesoKg: 4, relleno: 'Nutella' });
    });

    it('una vencida no se reenvía dos veces', async () => {
      const vencida = await crearVencida();
      const { body: b } = await borrador(vencida.id).expect(200);
      await reenviar(vencida.id, datosDelBorrador(b)).expect(201);
      // La nueva ya no cuenta como en curso: así se prueba el segundo intento sin chocar con el límite.
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "estado" = 'Rechazada' WHERE "solicitudOriginalId" = $1`,
        [vencida.id],
      );

      const segundo = await reenviar(vencida.id, datosDelBorrador(b)).expect(
        409,
      );
      const otroBorrador = await borrador(vencida.id).expect(409);

      expect(segundo.body.erroresGenerales[0]).toMatch(/ya fue reenviada/);
      expect(otroBorrador.body.erroresGenerales[0]).toMatch(/ya fue reenviada/);
    });

    it('dos reenvíos a la vez de la misma solicitud no pasan los dos', async () => {
      const vencida = await crearVencida();
      const { body: b } = await borrador(vencida.id).expect(200);

      const respuestas = await Promise.all([
        reenviar(vencida.id, datosDelBorrador(b)),
        reenviar(vencida.id, datosDelBorrador(b)),
      ]);

      expect(respuestas.map((r) => r.status).sort((x, y) => x - y)).toEqual([
        201, 409,
      ]);
    });

    it('solo se reenvía una solicitud vencida', async () => {
      const { body: pendiente } = await crear(
        tokenA,
        await tortaValida(),
      ).expect(201);

      const { body } = await reenviar(pendiente.id, await tortaValida()).expect(
        409,
      );
      await borrador(pendiente.id).expect(409);

      expect(body.erroresGenerales[0]).toMatch(/venció sin respuesta/);
    });

    it('no se puede reenviar la solicitud de otro cliente', async () => {
      const vencida = await crearVencida();

      await borrador(vencida.id, tokenB).expect(404);
      await reenviar(vencida.id, await tortaValida(), tokenB).expect(404);
    });

    it('el reenvío pasa por las mismas validaciones, junto a cada campo', async () => {
      const vencida = await crearVencida();

      const { body } = await reenviar(
        vencida.id,
        await tortaValida({ pisos: [piso({ pesoKg: 0.5 })] }),
      ).expect(400);
      const fechaMala = await reenviar(
        vencida.id,
        await tortaValida({ fecha: sumarDias(fechaLocalISO(), 1) }),
      ).expect(422);

      expect(body.errores['pisos.0.pesoKg']).toHaveLength(1);
      expect(fechaMala.body.errores.fecha[0]).toMatch(
        /tiempo mínimo de anticipación/,
      );
    });

    it('si ya tiene otra solicitud en curso, el límite también se aplica al reenvío', async () => {
      const vencida = await crearVencida();
      await crear(tokenA, await tortaValida()).expect(201);

      const { body } = await reenviar(vencida.id, await tortaValida()).expect(
        409,
      );

      expect(body.erroresGenerales[0]).toMatch(/pedido personalizado en curso/);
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

    it('una solicitud pendiente figura con el monto "a confirmar" y hasta cuándo se la responde', async () => {
      const { body: creada } = await crear(tokenA, await tortaValida()).expect(
        201,
      );

      const { body } = await misPedidos().expect(200);

      expect(body).toHaveLength(1);
      expect(body[0]).toMatchObject({
        tipo: 'Solicitud',
        id: creada.id,
        numero: creada.numeroSolicitud,
        tipoEtiqueta: 'Torta personalizada',
        estado: 'Pendiente',
        montoTotal: null,
        montoAbonado: 0,
      });
      expect(body[0].mensaje).toMatch(
        /^En revisión por el negocio\. Respuesta estimada antes del/,
      );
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
      const { body: solicitud } = await crear(
        tokenA,
        await tortaValida(),
      ).expect(201);
      const numeros = (filas: { tipo: string; fechaRetiro: string }[]) =>
        filas.map((f) =>
          f.tipo === 'Solicitud' ? 'solicitud' : f.fechaRetiro.slice(0, 7),
        );

      const porCompra = await misPedidos().expect(200);
      expect(numeros(porCompra.body)).toEqual([
        'solicitud',
        '2030-01',
        '2030-06',
      ]);
      expect(porCompra.body[0].fechaCompra).toBe(solicitud.fechaSolicitud);

      const porRetiro = await misPedidos(tokenA, 'retiro').expect(200);
      expect(numeros(porRetiro.body)).toEqual([
        '2030-06',
        '2030-01',
        'solicitud',
      ]);

      const primeroLoMasAntiguo = await misPedidos(
        tokenA,
        'compra',
        'antiguo',
      ).expect(200);
      expect(numeros(primeroLoMasAntiguo.body)).toEqual([
        '2030-06',
        '2030-01',
        'solicitud',
      ]);
      await misPedidos(tokenA, 'compra', 'cualquiera').expect(400);
    });

    it('un orden que no existe se señala junto al campo', async () => {
      const { body } = await misPedidos(tokenA, 'precio').expect(400);

      expect(body.errores.orden).toEqual([
        'Elegí cómo ordenar: por fecha de compra o por fecha de retiro.',
      ]);
    });

    it('una solicitud vencida y una rechazada explican su estado', async () => {
      const { body: creada } = await crear(tokenA, await tortaValida()).expect(
        201,
      );

      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "estado" = 'Vencida' WHERE "id" = $1`,
        [creada.id],
      );
      const vencida = await misPedidos().expect(200);
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "estado" = 'Rechazada', "motivoRechazo" = 'Fecha ocupada', "mensajeRechazo" = 'Probá con otra fecha' WHERE "id" = $1`,
        [creada.id],
      );
      const rechazada = await misPedidos().expect(200);

      expect(vencida.body[0].mensaje).toBe(
        'No pudimos responderla a tiempo. Podés reenviarla con los mismos datos.',
      );
      expect(rechazada.body[0].mensaje).toBe(
        'Fecha ocupada. Probá con otra fecha',
      );
    });

    it('cada cliente ve solo lo suyo', async () => {
      await crear(tokenA, await tortaValida()).expect(201);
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

    it('la imagen subida se adjunta a la solicitud y se ve en su detalle con su dirección', async () => {
      const { body: imagen } = await subir(PNG).expect(201);

      const { body: creada } = await crear(
        tokenA,
        await tortaValida({ imagenes: [imagen.ruta] }),
      ).expect(201);
      const { body: detalle } = await http()
        .get(`/api/solicitudes/${creada.id}`)
        .set(como(tokenA))
        .expect(200);

      expect(creada.cantidadImagenes).toBe(1);
      expect(detalle.imagenes).toEqual([
        { ruta: imagen.ruta, url: imagen.url },
      ]);
    });
  });

  describe('consultar las solicitudes propias', () => {
    it('lista las propias, y cada cliente ve solo las suyas', async () => {
      const { body: creada } = await crear(tokenA, await tortaValida()).expect(
        201,
      );

      const propias = await http()
        .get('/api/solicitudes')
        .set(como(tokenA))
        .expect(200);
      const ajenas = await http()
        .get('/api/solicitudes')
        .set(como(tokenB))
        .expect(200);

      expect(propias.body.map((s: { id: string }) => s.id)).toEqual([
        creada.id,
      ]);
      expect(ajenas.body).toEqual([]);
    });

    it('muestra el detalle de una propia y no encuentra las de otro cliente', async () => {
      const { body: creada } = await crear(tokenA, await tortaValida()).expect(
        201,
      );

      const detalle = await http()
        .get(`/api/solicitudes/${creada.id}`)
        .set(como(tokenA))
        .expect(200);
      const ajena = await http()
        .get(`/api/solicitudes/${creada.id}`)
        .set(como(tokenB))
        .expect(404);

      expect(detalle.body.numeroSolicitud).toBe(creada.numeroSolicitud);
      expect(ajena.body.erroresGenerales).toEqual([
        'No encontramos esa solicitud.',
      ]);
    });
  });
});
