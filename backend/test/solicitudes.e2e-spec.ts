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
  tamano: 'Mediano',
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
    await app.close();
  });

  beforeEach(async () => {
    await limpiarSolicitudes();
    almacenamiento.archivos.clear();
    correos = [];
    almacenamiento.caido = false;
  });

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
      expect(body.sabores).toContainEqual({ valor: 'Cafe', etiqueta: 'Café' });
      expect(body.rellenos.length).toBe(7);
      expect(body.tamanos).toEqual([
        { valor: 'Pequeno', etiqueta: 'Pequeño' },
        { valor: 'Mediano', etiqueta: 'Mediano' },
        { valor: 'Grande', etiqueta: 'Grande' },
      ]);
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
      ['Torta', 4],
      ['MesaDulce', 30],
      ['TortaConMesaDulce', 60],
    ])(
      'para %s no ofrece fechas con menos de %i días de anticipación',
      async (tipo, dias) => {
        const { body } = await primerRetiro(tipo);

        expect(body.anticipacionDias).toBe(dias);
        expect(body.dias[0].fecha >= sumarDias(fechaLocalISO(), dias)).toBe(
          true,
        );
        expect(body.fechaMinima).toBe(body.dias[0].fecha);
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

    it('el tamaño se elige de la lista: pequeño, mediano o grande', async () => {
      const { body } = await estimar({
        tipoPedido: 'Torta',
        cubierta: 'Crema',
        pisos: [piso({ tamano: '20 cm' })],
      }).expect(400);

      expect(body.errores['pisos.0.tamano']).toEqual([
        'Elegí el tamaño del piso.',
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

    it.each([
      ['forma', { forma: 'Otra' }, 'pisos.0.formaPersonalizada'],
      ['sabor', { sabor: 'Otro' }, 'pisos.0.saborPersonalizado'],
      ['relleno', { relleno: 'Otro' }, 'pisos.0.rellenoPersonalizado'],
    ])(
      'si elige "Otro" en %s y no lo describe, lo señala',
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
    it('registra una solicitud pendiente, con su número, su plazo de respuesta y el precio estimado', async () => {
      const datos = await tortaValida({
        pisos: [
          piso({ pesoKg: 2 }),
          piso({
            pesoKg: 1,
            sabor: 'Otro',
            saborPersonalizado: 'Dulce de leche y nuez',
          }),
        ],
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
        sabor: 'Dulce de leche y nuez',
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

    const administradoresActivos = async (): Promise<string[]> =>
      (
        await dataSource.query(
          `SELECT p."email" FROM "usuario" u
           JOIN "rol" r ON r."id" = u."rolId" AND r."nombre" = 'Administrador'
           JOIN "persona" p ON p."id" = u."personaId"
           WHERE u."activo" = true AND p."email" IS NOT NULL`,
        )
      ).map((fila: { email: string }) => fila.email);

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
        const alAdministrador = correos.filter((c) => c.para === email);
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

  describe('Mis Pedidos', () => {
    const misPedidos = (token = tokenA) =>
      http().get('/api/mis-pedidos').set(como(token));

    /** Una compra online ya registrada, con el estado y el retiro que se indiquen. */
    const crearCompra = (
      estado: string,
      retiro: string,
      clienteId = idA,
      monto = 6000,
    ) =>
      dataSource.query(
        `INSERT INTO "venta" ("fechaHora", "montoTotal", "canalOrigen", "estado", "fechaHoraRetiro", "clienteId")
         VALUES (now(), $1, 'Online', $2, $3, $4)`,
        [monto, estado, retiro, clienteId],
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

    it('ordena todo por fecha de retiro, lo que se retira antes primero', async () => {
      await crearCompra('PagadoPendienteDeRetiro', '2030-06-10T15:00:00Z');
      await crear(tokenA, await tortaValida()).expect(201);
      await crearCompra('PagadoPendienteDeRetiro', '2030-01-10T15:00:00Z');

      const { body } = await misPedidos().expect(200);

      const retiros = body.map((p: { fechaRetiro: string }) =>
        new Date(p.fechaRetiro).getTime(),
      );
      expect(retiros).toEqual([...retiros].sort((a, b) => a - b));
      expect(body).toHaveLength(3);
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

      expect(vencida.body[0].mensaje).toBe('No pudimos responderla a tiempo.');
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
