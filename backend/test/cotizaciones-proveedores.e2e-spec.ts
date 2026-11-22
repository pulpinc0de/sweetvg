import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { unidadesMedidaSeed } from '../src/database/seeds/unidades-medida.seed';
import { AlmacenamientoService } from '../src/integraciones/almacenamiento/almacenamiento.service';
import {
  CorreoService,
  type MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import { CotizacionesAutomaticasService } from '../src/modules/reportes-automatizaciones/automatizaciones/cotizaciones-automaticas/cotizaciones-automaticas.service';
import { RondasCotizacionService } from '../src/modules/reportes-automatizaciones/automatizaciones/cotizaciones-automaticas/rondas-cotizacion.service';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import {
  NombreRol,
  Rol,
} from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const APELLIDO = 'Cotizaprueba';
const CLAVE = 'Clave2026';
const CORREO_EMPLEADO = 'cotiza.empleado.e2e@sweetvg.test';
const CORREO_ADMIN = 'cotiza.admin.e2e@sweetvg.test';
/** Todo proveedor e insumo de la prueba empieza así, para borrarlos al terminar. */
const PREFIJO = 'E2E Cotiza';
const CORREO_P1 = 'cotiza.molino.e2e@sweetvg.test';
const CORREO_P2 = 'cotiza.norte.e2e@sweetvg.test';
const CORREO_P3 = 'cotiza.viejo.e2e@sweetvg.test';

type Item = {
  detalleId: string;
  insumo: string;
  cantidadSolicitada: number;
};

describe('Cotizaciones a proveedores (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenEmpleado: string;
  let tokenAdmin: string;
  let kiloId: string;
  let p1: string;
  let p2: string;
  let p3: string;
  let configAnterior: Record<string, unknown>;
  const correos: MensajeCorreo[] = [];

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;
  const proveedores = `SELECT "id" FROM "proveedor" WHERE "nombre" LIKE '${PREFIJO}%'`;
  const insumos = `SELECT "id" FROM "insumo" WHERE "nombre" LIKE '${PREFIJO}%'`;

  async function limpiarCotizaciones() {
    await dataSource.query(
      `DELETE FROM "detalle_sdc" WHERE "insumoId" IN (${insumos})`,
    );
    await dataSource.query(
      `DELETE FROM "solicitud_cotizacion" WHERE "proveedorId" IN (${proveedores})`,
    );
    await dataSource.query(
      `DELETE FROM "ronda_cotizacion" r WHERE NOT EXISTS (SELECT 1 FROM "solicitud_cotizacion" s WHERE s."rondaId" = r."id")`,
    );
  }

  async function limpiarTodo() {
    await limpiarCotizaciones();
    await dataSource.query(`DELETE FROM "insumo" WHERE "nombre" LIKE $1`, [
      `${PREFIJO}%`,
    ]);
    await dataSource.query(`DELETE FROM "proveedor" WHERE "nombre" LIKE $1`, [
      `${PREFIJO}%`,
    ]);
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

  async function crearUsuario(rol: NombreRol, nombre: string, email: string) {
    const persona = await dataSource
      .getRepository(Persona)
      .save({ nombre, apellido: APELLIDO, telefono: null, email });
    await dataSource.getRepository(Usuario).save({
      persona,
      rol: await dataSource.getRepository(Rol).findOneByOrFail({ nombre: rol }),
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

  async function crearProveedor(
    nombre: string,
    email: string,
    telefono: string,
  ) {
    const { body } = await http()
      .post('/api/proveedores')
      .set(como(tokenAdmin))
      .send({
        nombre: `${PREFIJO} ${nombre}`,
        email,
        telefono,
        contacto: nombre,
      })
      .expect(201);
    return body.id as string;
  }

  /** Un insumo sin stock, con mínimo 10 y máximo 50: se piden 50. */
  async function crearInsumo(nombre: string, proveedorIds: string[]) {
    const { body } = await http()
      .post('/api/insumos')
      .set(como(tokenAdmin))
      .send({
        nombre: `${PREFIJO} ${nombre}`,
        unidadMedidaId: kiloId,
        esPerecedero: false,
        stockMinimo: 10,
        stockMaximo: 50,
        proveedorIds,
      })
      .expect(201);
    return body.id as string;
  }

  const pedir = (ids: string[]) =>
    app.get(CotizacionesAutomaticasService).pedirCotizaciones(ids);

  /** El enlace del último correo que recibió el proveedor. */
  function enlaceDe(email: string): string {
    const correo = correos
      .filter((c) => c.para === email && c.texto.includes('/cotizacion/'))
      .at(-1);
    const token = /\/cotizacion\/([\w-]+)/.exec(correo?.texto ?? '')?.[1];
    if (!token) throw new Error(`${email} no recibió un enlace`);
    return token;
  }

  const ver = (token: string) =>
    http().get(`/api/cotizacion-proveedor/${token}`);
  const responder = (token: string, items: Record<string, unknown>[]) =>
    http().put(`/api/cotizacion-proveedor/${token}`).send({ items });

  /** Los ítems que ve el proveedor, para responder por nombre de insumo. */
  async function itemsDe(token: string): Promise<Record<string, Item>> {
    const { body } = await ver(token).expect(200);
    return Object.fromEntries(
      (body.items as Item[]).map((i) => [
        i.insumo.replace(`${PREFIJO} `, ''),
        i,
      ]),
    );
  }

  const rondaDeLaPrueba = async (): Promise<string> =>
    (
      await dataSource.query(
        `SELECT r."id" FROM "ronda_cotizacion" r WHERE EXISTS (SELECT 1 FROM "solicitud_cotizacion" s WHERE s."rondaId" = r."id" AND s."proveedorId" IN (${proveedores})) ORDER BY r."numero" DESC LIMIT 1`,
      )
    )[0].id;

  const panel = (ruta: string, token = tokenAdmin) =>
    http().get(`/api/cotizaciones/${ruta}`).set(como(token));
  const accion = (ruta: string, cuerpo?: object) =>
    http()
      .post(`/api/cotizaciones/${ruta}`)
      .set(como(tokenAdmin))
      .send(cuerpo ?? {});

  const asuntosPara = (email: string) =>
    correos.filter((c) => c.para === email).map((c) => c.asunto);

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
      .overrideProvider(CorreoService)
      .useValue({
        enviar: (mensaje: MensajeCorreo) => {
          correos.push(mensaje);
          return Promise.resolve();
        },
      })
      .overrideProvider(AlmacenamientoService)
      .useValue({
        guardar: () => Promise.resolve(),
        urlFirmada: () => Promise.resolve('https://almacenamiento.test/x'),
        eliminar: () => Promise.resolve(),
      })
      .compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    dataSource = app.get(DataSource);
    await unidadesMedidaSeed.ejecutar(dataSource);
    [{ id: kiloId }] = await dataSource.query(
      `SELECT "id" FROM "unidad_medida" WHERE "sigla" = 'kg'`,
    );
    [configAnterior] = await dataSource.query(
      `SELECT "cotizacionAutomaticaActiva", "encargoAutomaticoActivo", "horasValidezCotizacion" FROM "configuracion_sistema"`,
    );
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "cotizacionAutomaticaActiva" = true, "encargoAutomaticoActivo" = false, "horasValidezCotizacion" = 48`,
    );

    await limpiarTodo();
    tokenEmpleado = await crearUsuario('Empleado', 'Ema', CORREO_EMPLEADO);
    tokenAdmin = await crearUsuario('Administrador', 'Ada', CORREO_ADMIN);
  }, 60_000);

  afterAll(async () => {
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "cotizacionAutomaticaActiva" = $1, "encargoAutomaticoActivo" = $2, "horasValidezCotizacion" = $3`,
      [
        configAnterior.cotizacionAutomaticaActiva,
        configAnterior.encargoAutomaticoActivo,
        configAnterior.horasValidezCotizacion,
      ],
    );
    await limpiarTodo();
    await app.close();
  });

  beforeEach(async () => {
    correos.length = 0;
    await limpiarCotizaciones();
    await dataSource.query(`DELETE FROM "insumo" WHERE "nombre" LIKE $1`, [
      `${PREFIJO}%`,
    ]);
    await dataSource.query(`DELETE FROM "proveedor" WHERE "nombre" LIKE $1`, [
      `${PREFIJO}%`,
    ]);
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "encargoAutomaticoActivo" = false`,
    );
    p1 = await crearProveedor('Molino', CORREO_P1, '3751000011');
    p2 = await crearProveedor('Norte', CORREO_P2, '3751000012');
    p3 = await crearProveedor('Viejo', CORREO_P3, '3751000013');
  });

  /** Harina la venden el Molino y Norte; azúcar, solo el Molino. Responden los dos. */
  async function rondaRespondida(
    respuestaMolino: (items: Record<string, Item>) => Record<string, unknown>[],
    respuestaNorte: (items: Record<string, Item>) => Record<string, unknown>[],
  ) {
    const harina = await crearInsumo('Harina', [p1, p2]);
    const azucar = await crearInsumo('Azúcar', [p1]);
    await pedir([harina, azucar]);
    const molino = enlaceDe(CORREO_P1);
    const norte = enlaceDe(CORREO_P2);
    await responder(molino, respuestaMolino(await itemsDe(molino))).expect(200);
    await responder(norte, respuestaNorte(await itemsDe(norte))).expect(200);
    return { molino, norte, ronda: await rondaDeLaPrueba() };
  }

  describe('pedir cotización', () => {
    it('le pide a cada proveedor activo del insumo, con su enlace y el PDF, y el enlace muestra lo que se pide', async () => {
      const harina = await crearInsumo('Harina', [p1, p2, p3]);
      const azucar = await crearInsumo('Azúcar', [p1]);
      await http()
        .post(`/api/proveedores/${p3}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(200);

      const avisos = await pedir([harina, azucar]);

      expect(avisos).toHaveLength(2);
      expect(avisos.join(' ')).toContain(`${PREFIJO} Molino`);
      expect(avisos.join(' ')).toContain(`${PREFIJO} Norte`);
      expect(asuntosPara(CORREO_P3)).toEqual([]);
      const alMolino = correos.find((c) => c.para === CORREO_P1)!;
      expect(alMolino.texto).toContain('/cotizacion/');
      expect(alMolino.adjuntos?.[0].nombre).toMatch(/\.pdf$/);

      const { body } = await ver(enlaceDe(CORREO_P1)).expect(200);
      expect(body).toMatchObject({
        proveedor: `${PREFIJO} Molino`,
        abierta: true,
        motivoCerrada: null,
        fechaRespuesta: null,
      });
      expect(
        body.items.map((i: Item) => [i.insumo, i.cantidadSolicitada]),
      ).toEqual([
        [`${PREFIJO} Azúcar`, 50],
        [`${PREFIJO} Harina`, 50],
      ]);
      const vence = new Date(body.fechaVencimiento).getTime() - Date.now();
      expect(vence).toBeGreaterThan(47 * 3_600_000);
      const { body: alNorte } = await ver(enlaceDe(CORREO_P2)).expect(200);
      expect(alNorte.items).toHaveLength(1);
    });

    it('un enlace inventado no sirve para nada', async () => {
      await ver('esto-no-es-un-enlace-valido-de-nadie').expect(404);
      await responder('esto-no-es-un-enlace-valido-de-nadie', [
        {
          detalleId: '00000000-0000-4000-8000-000000000000',
          noLoTengo: true,
        },
      ]).expect(404);
    });
  });

  describe('la respuesta del proveedor', () => {
    it('valida cada insumo junto a su campo, y exige responderlos todos', async () => {
      const harina = await crearInsumo('Harina', [p1]);
      const azucar = await crearInsumo('Azúcar', [p1]);
      await pedir([harina, azucar]);
      const token = enlaceDe(CORREO_P1);
      const items = await itemsDe(token);

      const incompleta = await responder(token, [
        {
          detalleId: items.Harina.detalleId,
          precioUnitario: 1000,
          cantidadOfrecida: 10,
        },
      ]).expect(422);
      expect(incompleta.body.errores.items).toHaveLength(1);

      const sinCantidad = await responder(token, [
        { detalleId: items.Harina.detalleId, precioUnitario: 1000 },
        { detalleId: items['Azúcar'].detalleId, noLoTengo: true },
      ]).expect(422);
      expect(sinCantidad.body.errores['items.0.cantidadOfrecida']).toEqual([
        'Indicá cuánto podés entregar, o marcá que no lo tenés.',
      ]);

      const precioMal = await responder(token, [
        {
          detalleId: items.Harina.detalleId,
          precioUnitario: 0,
          cantidadOfrecida: 5,
        },
        { detalleId: items['Azúcar'].detalleId, noLoTengo: true },
      ]).expect(400);
      expect(precioMal.body.errores['items.0.precioUnitario']).toHaveLength(1);
    });

    it('puede corregir sus precios mientras la cotización siga abierta', async () => {
      const harina = await crearInsumo('Harina', [p1, p2]);
      await pedir([harina]);
      const token = enlaceDe(CORREO_P1);
      const { Harina } = await itemsDe(token);

      await responder(token, [
        {
          detalleId: Harina.detalleId,
          precioUnitario: 1000,
          cantidadOfrecida: 50,
        },
      ]).expect(200);
      const { body } = await responder(token, [
        {
          detalleId: Harina.detalleId,
          precioUnitario: 950.5,
          cantidadOfrecida: 40,
        },
      ]).expect(200);

      expect(body.abierta).toBe(true);
      expect(body.items[0]).toMatchObject({
        precioUnitario: 950.5,
        cantidadOfrecida: 40,
        noLoTengo: false,
      });
      const ronda = await panel(`rondas/${await rondaDeLaPrueba()}`).expect(
        200,
      );
      expect(ronda.body).toMatchObject({ estado: 'Abierta', respondieron: 1 });
    });
  });

  describe('cierre y reparto', () => {
    it('con todos respondidos se cierra: el más barato da lo que puede y el resto va al siguiente', async () => {
      const { molino, ronda } = await rondaRespondida(
        (i) => [
          {
            detalleId: i.Harina.detalleId,
            precioUnitario: 1000,
            cantidadOfrecida: 30,
          },
          { detalleId: i['Azúcar'].detalleId, noLoTengo: true },
        ],
        (i) => [
          {
            detalleId: i.Harina.detalleId,
            precioUnitario: 1200,
            cantidadOfrecida: 100,
          },
        ],
      );

      const { body } = await panel(`rondas/${ronda}`).expect(200);
      expect(body).toMatchObject({
        estado: 'Cerrada',
        estadoEtiqueta: 'Para encargar',
        proveedores: 2,
        respondieron: 2,
        acciones: { cerrar: false, encargar: true },
      });
      const [azucar, harina] = body.insumos;
      expect(harina.ofertas).toEqual([
        expect.objectContaining({
          proveedor: `${PREFIJO} Molino`,
          precioUnitario: 1000,
          cantidadEncargada: 30,
        }),
        expect.objectContaining({
          proveedor: `${PREFIJO} Norte`,
          precioUnitario: 1200,
          cantidadEncargada: 20,
        }),
      ]);
      expect(harina.faltante).toBe(0);
      expect(azucar.faltante).toBe(50);
      // Al Administrador le llega la comparación; al proveedor, que ya se cerró.
      const aviso = correos.find(
        (c) => c.para === CORREO_ADMIN && c.asunto.startsWith('Se cerró'),
      )!;
      expect(aviso.texto).toContain('nadie lo cotizó');
      expect(aviso.texto).toContain(`30 kg a ${PREFIJO} Molino`);
      const vista = await ver(molino).expect(200);
      expect(vista.body).toMatchObject({ abierta: false });
      expect(vista.body.motivoCerrada).toContain('Gracias por responder');
      const cerrada = await responder(molino, [
        {
          detalleId: vista.body.items[0].detalleId,
          precioUnitario: 1,
          cantidadOfrecida: 1,
        },
        { detalleId: vista.body.items[1].detalleId, noLoTengo: true },
      ]).expect(409);
      expect(cerrada.body.erroresGenerales[0]).toContain('ya se cerró');
    });

    it('el Administrador encarga: a cada ganador le llega lo suyo, y no se encarga dos veces', async () => {
      const { ronda } = await rondaRespondida(
        (i) => [
          {
            detalleId: i.Harina.detalleId,
            precioUnitario: 1000,
            cantidadOfrecida: 30,
          },
          {
            detalleId: i['Azúcar'].detalleId,
            precioUnitario: 800,
            cantidadOfrecida: 50,
          },
        ],
        (i) => [
          {
            detalleId: i.Harina.detalleId,
            precioUnitario: 1200,
            cantidadOfrecida: 100,
          },
        ],
      );
      correos.length = 0;

      const { body } = await accion(`rondas/${ronda}/encargar`).expect(200);

      expect(body).toMatchObject({ estado: 'Encargada', avisos: [] });
      const alMolino = correos.find((c) => c.para === CORREO_P1)!;
      expect(alMolino.asunto).toMatch(/^Encargo de la cotización N° \d+/);
      expect(alMolino.texto).toContain(`${PREFIJO} Harina: 30 kg`);
      expect(alMolino.texto).toContain(`${PREFIJO} Azúcar: 50 kg`);
      const alNorte = correos.find((c) => c.para === CORREO_P2)!;
      expect(alNorte.texto).toContain(`${PREFIJO} Harina: 20 kg`);
      const molino = body.solicitudes.find(
        (s: { proveedor: string }) => s.proveedor === `${PREFIJO} Molino`,
      );
      expect(molino).toMatchObject({
        totalEncargado: 70000,
        puedeCalificar: true,
      });

      const otra = await accion(`rondas/${ronda}/encargar`).expect(409);
      expect(otra.body.erroresGenerales).toEqual([
        'Esta cotización ya se encargó.',
      ]);
    });

    it('con el encargo automático activado, al cerrarse se encarga sola', async () => {
      await http()
        .patch('/api/configuracion/cotizacion-automatica')
        .set(como(tokenAdmin))
        .send({ encargoAutomatico: true })
        .expect(200, { activa: true, encargoAutomatico: true });

      const { ronda } = await rondaRespondida(
        (i) => [
          {
            detalleId: i.Harina.detalleId,
            precioUnitario: 1000,
            cantidadOfrecida: 50,
          },
          { detalleId: i['Azúcar'].detalleId, noLoTengo: true },
        ],
        (i) => [{ detalleId: i.Harina.detalleId, noLoTengo: true }],
      );

      const { body } = await panel(`rondas/${ronda}`).expect(200);
      expect(body.estado).toBe('Encargada');
      expect(asuntosPara(CORREO_P1).some((a) => a.startsWith('Encargo'))).toBe(
        true,
      );
      expect(asuntosPara(CORREO_P2).some((a) => a.startsWith('Encargo'))).toBe(
        false,
      );
    });

    it('vencido el plazo la cierra el proceso automático: el que no respondió queda vencido y su enlace ya no sirve', async () => {
      const harina = await crearInsumo('Harina', [p1, p2]);
      await pedir([harina]);
      const molino = enlaceDe(CORREO_P1);
      const norte = enlaceDe(CORREO_P2);
      const { Harina } = await itemsDe(molino);
      await responder(molino, [
        {
          detalleId: Harina.detalleId,
          precioUnitario: 1000,
          cantidadOfrecida: 50,
        },
      ]).expect(200);
      const ronda = await rondaDeLaPrueba();
      await dataSource.query(
        `UPDATE "solicitud_cotizacion" SET "fechaVencimiento" = now() - interval '1 minute' WHERE "rondaId" = $1`,
        [ronda],
      );

      await app.get(RondasCotizacionService).cerrarVencidas();

      const { body } = await panel(`rondas/${ronda}`).expect(200);
      expect(body.estado).toBe('Cerrada');
      const vencida = body.solicitudes.find(
        (s: { proveedor: string }) => s.proveedor === `${PREFIJO} Norte`,
      );
      expect(vencida).toMatchObject({
        estado: 'Vencida',
        puedeReenviarEnlace: false,
      });
      const vista = await ver(norte).expect(200);
      expect(vista.body.abierta).toBe(false);
      await responder(norte, [
        { detalleId: Harina.detalleId, noLoTengo: true },
      ]).expect(409);
    });

    it('si nadie respondió, se cierra sin nada para encargar', async () => {
      const harina = await crearInsumo('Harina', [p1]);
      await pedir([harina]);
      const ronda = await rondaDeLaPrueba();

      const { body } = await accion(`rondas/${ronda}/cerrar`).expect(200);

      expect(body).toMatchObject({
        estado: 'Cerrada',
        acciones: { cerrar: false, encargar: false },
      });
      const encargo = await accion(`rondas/${ronda}/encargar`).expect(409);
      expect(encargo.body.erroresGenerales[0]).toContain('Nadie cotizó');
      await accion(`rondas/${ronda}/cerrar`).expect(409);
    });
  });

  describe('enlace nuevo y calificación', () => {
    it('reenviar el enlace: el nuevo sirve y el anterior ya no', async () => {
      const harina = await crearInsumo('Harina', [p1]);
      await pedir([harina]);
      const viejo = enlaceDe(CORREO_P1);
      const ronda = await rondaDeLaPrueba();
      const { body: detalle } = await panel(`rondas/${ronda}`).expect(200);

      const { body } = await accion(
        `solicitudes/${detalle.solicitudes[0].id}/reenviar-enlace`,
      ).expect(200);

      expect(body.avisos[0]).toContain('un enlace nuevo');
      const nuevo = enlaceDe(CORREO_P1);
      expect(nuevo).not.toBe(viejo);
      await ver(viejo).expect(404);
      await ver(nuevo).expect(200);
    });

    it('se califica un encargo, cuenta para el promedio del proveedor y desempata a igual precio', async () => {
      // Primera ronda: los dos cotizan igual y gana el que respondió antes (el Molino).
      const { ronda } = await rondaRespondida(
        (i) => [
          {
            detalleId: i.Harina.detalleId,
            precioUnitario: 1000,
            cantidadOfrecida: 50,
          },
          { detalleId: i['Azúcar'].detalleId, noLoTengo: true },
        ],
        (i) => [
          {
            detalleId: i.Harina.detalleId,
            precioUnitario: 1000,
            cantidadOfrecida: 50,
          },
        ],
      );
      const { body: encargada } = await accion(
        `rondas/${ronda}/encargar`,
      ).expect(200);
      const solicitudDe = (nombre: string) =>
        encargada.solicitudes.find(
          (s: { proveedor: string }) => s.proveedor === `${PREFIJO} ${nombre}`,
        ).id as string;

      const sinEncargo = await accion(
        `solicitudes/${solicitudDe('Norte')}/calificar`,
        { despacho: 5, precio: 5, calidad: 5 },
      ).expect(409);
      expect(sinEncargo.body.erroresGenerales[0]).toContain(
        'Solo se califica un encargo',
      );
      for (const despacho of [0, 6, 3.5, 'Alto']) {
        const { body: rechazo } = await accion(
          `solicitudes/${solicitudDe('Molino')}/calificar`,
          { despacho, precio: 3, calidad: 3 },
        ).expect(400);
        expect(rechazo.errores.despacho).toEqual(['Elegí de 1 a 5 estrellas.']);
      }
      const { body: calificada } = await accion(
        `solicitudes/${solicitudDe('Molino')}/calificar`,
        { despacho: 5, precio: 3, calidad: 4 },
      ).expect(200);
      expect(
        calificada.solicitudes.find(
          (s: { proveedor: string }) => s.proveedor === `${PREFIJO} Molino`,
        ),
      ).toMatchObject({
        calificacion: { despacho: 5, precio: 3, calidad: 4 },
        promedioProveedor: { general: 4, cantidad: 1 },
      });
      const { body: ficha } = await http()
        .get(`/api/proveedores/${p1}`)
        .set(como(tokenAdmin))
        .expect(200);
      expect(ficha.calificacion).toEqual({
        despacho: 5,
        precio: 3,
        calidad: 4,
        general: 4,
        cantidad: 1,
      });

      // Segunda ronda: Norte responde primero, pero a igual precio gana el mejor calificado.
      correos.length = 0;
      const leche = await crearInsumo('Leche', [p1, p2]);
      await pedir([leche]);
      const norte = enlaceDe(CORREO_P2);
      const molino = enlaceDe(CORREO_P1);
      await responder(norte, [
        {
          detalleId: (await itemsDe(norte)).Leche.detalleId,
          precioUnitario: 1000,
          cantidadOfrecida: 50,
        },
      ]).expect(200);
      await responder(molino, [
        {
          detalleId: (await itemsDe(molino)).Leche.detalleId,
          precioUnitario: 1000,
          cantidadOfrecida: 50,
        },
      ]).expect(200);
      const { body } = await panel(`rondas/${await rondaDeLaPrueba()}`).expect(
        200,
      );
      expect(body.estado).toBe('Cerrada');
      const ganador = body.insumos[0].ofertas.find(
        (o: { cantidadEncargada: number | null }) => o.cantidadEncargada,
      );
      expect(ganador).toMatchObject({
        proveedor: `${PREFIJO} Molino`,
        calificacion: 4,
        cantidadEncargada: 50,
      });
    });

    it('solo el Administrador ve y maneja las cotizaciones', async () => {
      await panel('rondas', tokenEmpleado).expect(403);
      const { body } = await panel('rondas').expect(200);
      expect(Array.isArray(body.items)).toBe(true);
    });
  });
});
