import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { fechaLocalISO, sumarDias } from '../src/common/utils/fechas';
import {
  CorreoService,
  type MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import { ClientesService } from '../src/modules/clientes/clientes.service';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import {
  NombreRol,
  Rol,
} from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

/** Un apellido que no usa nadie más en la base: los usuarios de esta prueba lo llevan. */
const APELLIDO = 'Campanaprueba';
/**
 * Umbral alto y clientes de prueba con fechas de hace más de 5 años: así, aunque otras pruebas
 * corran a la vez, la campaña no les escribe a sus clientes (ni a los reales de la base).
 */
const UMBRAL = 1500;
const CLAVE = 'Clave2026';

describe('Campaña de reactivación, MI-03 (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenAdmin: string;
  let tokenEmpleado: string;
  const correos: MensajeCorreo[] = [];
  const ejecucionesCreadas: string[] = [];
  let configuracionOriginal: Record<string, unknown>;
  const ids: Record<'A' | 'B' | 'C' | 'D' | 'E', string> = {
    A: '',
    B: '',
    C: '',
    D: '',
    E: '',
  };

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarTodo() {
    if (ejecucionesCreadas.length > 0) {
      await dataSource.query(
        `DELETE FROM "ejecucion_campana" WHERE "id" = ANY($1)`,
        [ejecucionesCreadas],
      );
    }
    await dataSource.query(
      `DELETE FROM "cliente_campana" WHERE "clienteId" IN (${personas})`,
    );
    await dataSource.query(`DELETE FROM "cliente" WHERE "id" IN (${personas})`);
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

  async function crearUsuario(rolNombre: NombreRol, email: string) {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: rolNombre });
    const persona = await dataSource
      .getRepository(Persona)
      .save({ nombre: 'Pía', apellido: APELLIDO, telefono: null, email });
    await dataSource.getRepository(Usuario).save({
      persona,
      rol,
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

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CorreoService)
      .useValue({
        enviar: (mensaje: MensajeCorreo) => {
          correos.push(mensaje);
          return Promise.resolve();
        },
      })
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
    await limpiarTodo();
    tokenAdmin = await crearUsuario(
      NombreRol.Administrador,
      'campana.admin.e2e@sweetvg.test',
    );
    tokenEmpleado = await crearUsuario(
      NombreRol.Empleado,
      'campana.empleado.e2e@sweetvg.test',
    );
    configuracionOriginal = (
      await http().get('/api/campana-reactivacion').set(como(tokenAdmin))
    ).body;
    const hoy = fechaLocalISO();
    // Los clientes de CP-08 (A, B, C y D) y uno registrado hace tiempo sin compras (E).
    const crear = async (
      clave: keyof typeof ids,
      nombre: string,
      datos: Record<string, unknown>,
    ) => {
      const persona = await dataSource.getRepository(Persona).save({
        nombre,
        apellido: APELLIDO,
        telefono: null,
        email: `campana.${clave.toLowerCase()}.e2e@sweetvg.test`,
      });
      await dataSource.getRepository(Cliente).save({
        id: persona.id,
        estado: 'Activo',
        fechaRegistro: sumarDias(hoy, -3000),
        canalAlta: 'Online',
        fechaUltimaCompra: null,
        ...datos,
      } as unknown as Cliente);
      ids[clave] = persona.id;
    };
    await crear('A', 'Ana', { fechaUltimaCompra: sumarDias(hoy, -2000) });
    await crear('B', 'Beto', { fechaUltimaCompra: sumarDias(hoy, -10) });
    await crear('C', 'Ceci', {
      estado: 'Inactivo',
      fechaUltimaCompra: sumarDias(hoy, -2500),
    });
    await crear('D', 'Dani', { fechaRegistro: hoy });
    await crear('E', 'Eli', { fechaRegistro: sumarDias(hoy, -2000) });
  }, 60_000);

  afterAll(async () => {
    // Deja la campaña como estaba antes de la prueba.
    const original = configuracionOriginal as Record<string, unknown>;
    await http()
      .patch('/api/campana-reactivacion')
      .set(como(tokenAdmin))
      .send({
        umbralInactividadDias: original.umbralInactividadDias,
        diasSeguimiento: original.diasSeguimiento,
        diaEjecucion: original.diaEjecucion,
        horaEjecucion: original.horaEjecucion,
        plantillaCorreo: original.plantillaCorreo,
        plantillaCorreoSinCompras: original.plantillaCorreoSinCompras,
        comprasClienteFrecuente: original.comprasClienteFrecuente,
        diasRecordatorioCupon: original.diasRecordatorioCupon,
        reglas: (
          original.reglas as {
            segmento: string;
            porcentajePrincipal: number;
            porcentajePrueba: number;
          }[]
        ).map(({ segmento, porcentajePrincipal, porcentajePrueba }) => ({
          segmento,
          porcentajePrincipal,
          porcentajePrueba,
        })),
        activa: original.activa,
      });
    await limpiarTodo();
    await app.close();
  });

  const configuracion = (cambios: Record<string, unknown> = {}) => ({
    umbralInactividadDias: UMBRAL,
    diasSeguimiento: 30,
    diaEjecucion: 1,
    horaEjecucion: '09:00',
    plantillaCorreo: 'Hola {nombre_cliente}, volvé por {categoria_favorita}.',
    plantillaCorreoSinCompras:
      'Hola {nombre_cliente}, animate a tu primera compra.',
    comprasClienteFrecuente: 3,
    diasRecordatorioCupon: 5,
    reglas: [
      { segmento: 'SinCompras', porcentajePrincipal: 10, porcentajePrueba: 15 },
      { segmento: 'Ocasional', porcentajePrincipal: 10, porcentajePrueba: 15 },
      { segmento: 'Frecuente', porcentajePrincipal: 15, porcentajePrueba: 20 },
    ],
    activa: true,
    ...cambios,
  });
  const guardar = (cambios: Record<string, unknown> = {}, token = tokenAdmin) =>
    http()
      .patch('/api/campana-reactivacion')
      .set(como(token))
      .send(configuracion(cambios));
  const ejecutar = () =>
    http().post('/api/campana-reactivacion/ejecutar').set(como(tokenAdmin));
  const correoPara = (clave: keyof typeof ids) =>
    correos.filter(
      (c) => c.para === `campana.${clave.toLowerCase()}.e2e@sweetvg.test`,
    );

  it('valida el umbral mínimo, la plantilla al activar y las variables', async () => {
    const { body: umbral } = await guardar({ umbralInactividadDias: 5 }).expect(
      400,
    );
    expect(umbral.errores.umbralInactividadDias).toEqual([
      'El umbral mínimo de inactividad es 7 días para evitar envíos masivos no deseados.',
    ]);
    const { body: vacia } = await guardar({ plantillaCorreo: '   ' }).expect(
      422,
    );
    expect(vacia.errores.plantillaCorreo).toEqual([
      'Debe completar la plantilla de correo antes de activar el módulo.',
    ]);
    const { body: variable } = await guardar({
      plantillaCorreoSinCompras: 'Hola {nombre_cliente}, usá {codigo}',
    }).expect(422);
    expect(variable.errores.plantillaCorreoSinCompras[0]).toContain('{codigo}');
  });

  it('valida los porcentajes del cupón y que el recordatorio salga antes del vencimiento', async () => {
    const { body: porcentaje } = await guardar({
      reglas: [
        {
          segmento: 'SinCompras',
          porcentajePrincipal: 60,
          porcentajePrueba: 15,
        },
        {
          segmento: 'Ocasional',
          porcentajePrincipal: 10,
          porcentajePrueba: 15,
        },
        {
          segmento: 'Frecuente',
          porcentajePrincipal: 15,
          porcentajePrueba: 20,
        },
      ],
    }).expect(400);
    expect(porcentaje.errores['reglas.0.porcentajePrincipal']).toEqual([
      'Escribí un porcentaje de 1 a 50.',
    ]);
    const { body: recordatorio } = await guardar({
      diasSeguimiento: 10,
      diasRecordatorioCupon: 10,
    }).expect(422);
    expect(recordatorio.errores.diasRecordatorioCupon[0]).toMatch(
      /menos de 10 días antes/,
    );
  });

  it('desactivada no se puede ejecutar', async () => {
    await guardar({ activa: false }).expect(200);
    await ejecutar().expect(409);
  });

  it('previsualiza el correo con el marco común', async () => {
    const { body } = await http()
      .post('/api/campana-reactivacion/vista-previa')
      .set(como(tokenAdmin))
      .send({ tipo: 'Inactivo', plantilla: 'Hola {nombre_cliente}' })
      .expect(200);
    expect(body.asunto).toBe('¡Te extrañamos, María!');
    expect(body.html).toContain('Hola María');
    expect(body.html).toContain('<!doctype html>');
  });

  it('guardada y activa, informa la próxima ejecución', async () => {
    const { body } = await guardar().expect(200);
    expect(body.activa).toBe(true);
    expect(body.mensaje).toContain('Próxima ejecución del módulo');
    expect(body.proximaEjecucion).not.toBeNull();
  });

  /**
   * El porcentaje de cupón que le toca a un grupo: el menos entregado hasta ahora (si empatan, el
   * principal). La base puede tener contactos anteriores, así que se cuenta antes de ejecutar.
   */
  async function porcentajeQueToca(
    segmento: string,
    principal: number,
    prueba: number,
  ): Promise<number> {
    const [entregados] = await dataSource.query(
      `SELECT COUNT(*) FILTER (WHERE "porcentajeCupon" = $2)::int AS "principales",
              COUNT(*) FILTER (WHERE "porcentajeCupon" = $3)::int AS "pruebas"
         FROM "cliente_campana" WHERE "segmento" = $1`,
      [segmento, principal, prueba],
    );
    return entregados.pruebas < entregados.principales ? prueba : principal;
  }

  it('les escribe a los inactivos y a los registrados sin compras, y a nadie más (CP-08)', async () => {
    const porcentajes = {
      A: await porcentajeQueToca('Ocasional', 10, 15),
      E: await porcentajeQueToca('SinCompras', 10, 15),
    };
    const { body } = await ejecutar().expect(200);
    ejecucionesCreadas.push(body.ejecucionId);
    expect(correoPara('A')).toHaveLength(1);
    expect(correoPara('A')[0].asunto).toBe('¡Te extrañamos, Ana!');
    expect(correoPara('A')[0].texto).toContain('volvé por nuestros productos');
    expect(correoPara('E')).toHaveLength(1);
    expect(correoPara('E')[0].texto).toContain('animate a tu primera compra');
    // Cada uno con su cupón: Ana nunca compró desde que se contó (ocasional), Eli nunca compró.
    for (const clave of ['A', 'E'] as const) {
      expect(correoPara(clave)[0].texto).toMatch(
        new RegExp(
          `Tu cupón: [A-Z0-9]{8}[.] Te da un ${porcentajes[clave]}% de descuento en toda la vidriera`,
        ),
      );
    }
    const contactos = await dataSource.query(
      `SELECT "clienteId", "segmento", "porcentajeCupon", "codigoCupon", "fechaVencimientoCodigo"
         FROM "cliente_campana" WHERE "ejecucionId" = $1 AND "clienteId" = ANY($2)`,
      [body.ejecucionId, [ids.A, ids.E]],
    );
    const porCliente = new Map(
      contactos.map((c: { clienteId: string }) => [c.clienteId, c]),
    );
    expect(porCliente.get(ids.A)).toMatchObject({ segmento: 'Ocasional' });
    expect(porCliente.get(ids.E)).toMatchObject({ segmento: 'SinCompras' });
    for (const clave of ['A', 'E'] as const) {
      const contacto = porCliente.get(ids[clave]) as {
        porcentajeCupon: string;
      };
      expect(Number(contacto.porcentajeCupon)).toBe(porcentajes[clave]);
    }
    for (const c of contactos) {
      expect(c.codigoCupon).toMatch(/^[A-Z0-9]{8}$/);
      expect(new Date(c.fechaVencimientoCodigo).getTime()).toBeGreaterThan(
        Date.now() + 29 * 24 * 60 * 60 * 1000,
      );
    }
    expect(correoPara('B')).toHaveLength(0);
    expect(correoPara('C')).toHaveLength(0);
    expect(correoPara('D')).toHaveLength(0);
  });

  it('una segunda ejecución no les vuelve a escribir', async () => {
    const { body } = await ejecutar().expect(200);
    ejecucionesCreadas.push(body.ejecucionId);
    expect(correoPara('A')).toHaveLength(1);
    expect(correoPara('E')).toHaveLength(1);
  });

  it('si el cliente compra dentro del plazo, queda reactivado', async () => {
    await dataSource.transaction((manager) =>
      app
        .get(ClientesService)
        .registrarUltimaCompra(ids.A, fechaLocalISO(), manager),
    );
    const { body } = await http()
      .get('/api/reportes/campana-reactivacion')
      .query({ ejecucionId: ejecucionesCreadas[0] })
      .set(como(tokenAdmin))
      .expect(200);
    const nuestros = body.contactos.filter((c: { cliente: string }) =>
      c.cliente.endsWith(APELLIDO),
    );
    expect(
      nuestros.map((c: { cliente: string; estadoEtiqueta: string }) => [
        c.cliente,
        c.estadoEtiqueta,
      ]),
    ).toEqual([
      [`Ana ${APELLIDO}`, 'Reactivado'],
      [`Eli ${APELLIDO}`, 'En seguimiento'],
    ]);
    expect(body.hayEjecuciones).toBe(true);
    expect(
      body.porSegmento.map((g: { etiqueta: string }) => g.etiqueta),
    ).toEqual(['Nunca compró', 'Ocasional']);
    // Cada grupo con su porcentaje; con tan pocos contactados todavía no hay recomendación.
    expect(
      body.cupones.map((g: { segmento: string; aviso: string | null }) => [
        g.segmento,
        g.aviso !== null,
      ]),
    ).toEqual(
      expect.arrayContaining([
        ['SinCompras', true],
        ['Ocasional', true],
      ]),
    );
    expect(body.minimoParaRecomendar).toBe(10);
  });

  it('aceptar la recomendación pasa el porcentaje de prueba a principal', async () => {
    const { body } = await http()
      .post('/api/campana-reactivacion/usar-recomendado')
      .set(como(tokenAdmin))
      .send({ segmento: 'Ocasional', porcentaje: 15 })
      .expect(200);
    expect(
      body.reglas.find((r: { segmento: string }) => r.segmento === 'Ocasional'),
    ).toMatchObject({ porcentajePrincipal: 15, porcentajePrueba: 10 });
    // Un porcentaje que no se está probando no se acepta.
    await http()
      .post('/api/campana-reactivacion/usar-recomendado')
      .set(como(tokenAdmin))
      .send({ segmento: 'Ocasional', porcentaje: 33 })
      .expect(409);
    await http()
      .post('/api/campana-reactivacion/usar-recomendado')
      .set(como(tokenEmpleado))
      .send({ segmento: 'Ocasional', porcentaje: 10 })
      .expect(403);
  });

  it('el reporte valida la ejecución y descarga PDF y Excel', async () => {
    await http()
      .get('/api/reportes/campana-reactivacion')
      .query({ ejecucionId: '00000000-0000-4000-8000-000000000000' })
      .set(como(tokenAdmin))
      .expect(422);
    const pdf = await http()
      .get('/api/reportes/campana-reactivacion/pdf')
      .set(como(tokenAdmin))
      .buffer(true)
      .expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    const excel = await http()
      .get('/api/reportes/campana-reactivacion/excel')
      .set(como(tokenAdmin))
      .expect(200);
    expect(excel.headers['content-type']).toContain('spreadsheetml');
  });

  it('solo el Administrador configura la campaña y ve su reporte', async () => {
    await http()
      .get('/api/campana-reactivacion')
      .set(como(tokenEmpleado))
      .expect(403);
    await guardar({}, tokenEmpleado).expect(403);
    await http()
      .get('/api/reportes/campana-reactivacion')
      .set(como(tokenEmpleado))
      .expect(403);
  });
});
