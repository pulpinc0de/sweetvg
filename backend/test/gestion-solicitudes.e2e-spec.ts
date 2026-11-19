import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { catalogoSeed } from '../src/database/seeds/catalogo.seed';
import { configuracionSeed } from '../src/database/seeds/configuracion.seed';
import {
  ANTICIPACIONES_MINIMAS,
  rangoDeAnticipacion,
} from '../src/modules/reportes-automatizaciones/configuracion/parametros.definicion';
import { estadosPedidoSeed } from '../src/database/seeds/estados-pedido.seed';
import { AlmacenamientoService } from '../src/integraciones/almacenamiento/almacenamiento.service';
import {
  CorreoService,
  type MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const CORREO_A = 'gestion.a.e2e@sweetvg.test';
const CORREO_B = 'gestion.b.e2e@sweetvg.test';
const CORREO_EMPLEADO = 'gestion.empleado.e2e@sweetvg.test';
const CORREO_ADMIN = 'gestion.admin.e2e@sweetvg.test';
const CLAVE = 'Clave2026';
const VALOR_HORA = 4000;

/** Un almacenamiento en memoria: firma cualquier archivo que se haya "subido". */
class AlmacenamientoDePrueba {
  archivos = new Map<string, Buffer>();
  guardar(ruta: string, contenido: Buffer): Promise<void> {
    this.archivos.set(ruta, contenido);
    return Promise.resolve();
  }
  urlFirmada(ruta: string): Promise<string> {
    if (!this.archivos.has(ruta)) return Promise.reject(new Error('no existe'));
    return Promise.resolve(
      `https://almacenamiento.example/${ruta}?token=firmado`,
    );
  }
  eliminar(): Promise<void> {
    return Promise.resolve();
  }
}

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64),
]);

const piso = (cambios: Record<string, unknown> = {}) => ({
  forma: 'Redonda',
  pesoKg: 2,
  sabor: 'Chocolate',
  relleno: 'DulceDeLeche',
  ...cambios,
});

describe('Gestión de solicitudes por el negocio (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenA: string;
  let tokenEmpleado: string;
  let tokenAdmin: string;
  let idA: string;
  let idEmpleado: string;
  let valorHoraAnterior: number;
  let correos: MensajeCorreo[] = [];
  let correosQueFallan: string[] = [];
  const almacenamiento = new AlmacenamientoDePrueba();
  let precioCrema: number;
  let productoMesa: {
    productoId: string;
    nombre: string;
    precioUnidad: number;
  };

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const correosDe =
    '(' +
    [CORREO_A, CORREO_B, CORREO_EMPLEADO, CORREO_ADMIN]
      .map((c) => `'${c}'`)
      .join(', ') +
    ')';
  const personas = `SELECT "id" FROM "persona" WHERE "email" IN ${correosDe}`;

  async function limpiarSolicitudes() {
    // El pedido se borra primero: guarda una referencia a la solicitud de la que nació.
    await dataSource.query(
      `DELETE FROM "pedido" WHERE "clienteId" IN (${personas})`,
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
      .save({ nombre, apellido: 'Gestion', telefono, email });
    await dataSource.getRepository(Usuario).save({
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
    return { fecha: dia.fecha as string, hora: dia.horas[0] as string };
  }

  /** Una solicitud de torta enviada por el cliente A. */
  async function solicitarTorta(
    cambios: Record<string, unknown> = {},
    token = tokenA,
  ) {
    const retiro = await primerRetiro('Torta');
    const { body } = await http()
      .post('/api/solicitudes')
      .set(como(token))
      .send({
        tipoPedido: 'Torta',
        cubierta: 'Crema',
        pisos: [piso(), piso({ pesoKg: 1.5 })],
        fecha: retiro.fecha,
        hora: retiro.hora,
        tematica: 'Unicornios',
        dedicatoria: 'Feliz cumple Sofi',
        ...cambios,
      })
      .expect(201);
    return body;
  }

  /** Una solicitud de mesa dulce sola enviada por el cliente A. */
  async function solicitarMesaDulce(token = tokenA) {
    const retiro = await primerRetiro('MesaDulce');
    const { body } = await http()
      .post('/api/solicitudes')
      .set(como(token))
      .send({
        tipoPedido: 'MesaDulce',
        items: [{ productoId: productoMesa.productoId, cantidad: 12 }],
        fecha: retiro.fecha,
        hora: retiro.hora,
        aceptaTerminos: true,
      })
      .expect(201);
    return body;
  }

  const gestion = (ruta = '', token = tokenEmpleado) =>
    http().get(`/api/gestion-solicitudes${ruta}`).set(como(token));
  const presupuesto = (
    id: string,
    datos: Record<string, unknown>,
    token = tokenEmpleado,
  ) =>
    http()
      .post(`/api/gestion-solicitudes/${id}/presupuesto`)
      .set(como(token))
      .send(datos);
  const confirmar = (
    id: string,
    datos: Record<string, unknown>,
    token = tokenEmpleado,
  ) =>
    http()
      .post(`/api/gestion-solicitudes/${id}/confirmar`)
      .set(como(token))
      .send(datos);
  const rechazar = (
    id: string,
    datos: Record<string, unknown>,
    token = tokenEmpleado,
  ) =>
    http()
      .post(`/api/gestion-solicitudes/${id}/rechazar`)
      .set(como(token))
      .send(datos);

  const costosDeTorta = {
    costoDiseno: 8000,
    montoInsumosEspeciales: 5000,
    descripcionInsumosEspeciales: 'Topper de acrílico',
    horasManoObra: 3,
  };

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AlmacenamientoService)
      .useValue(almacenamiento)
      .overrideProvider(CorreoService)
      .useValue({
        enviar: (mensaje: MensajeCorreo) => {
          if (correosQueFallan.includes(mensaje.para)) {
            return Promise.reject(new Error('sin servicio'));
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
    await catalogoSeed.ejecutar(dataSource);
    await estadosPedidoSeed.ejecutar(dataSource);
    // El valor de la hora lo carga el Administrador: se fija uno para las pruebas y se devuelve al terminar.
    valorHoraAnterior = (
      await dataSource.query(
        `SELECT "costoManoObraHora" FROM "configuracion_sistema"`,
      )
    )[0].costoManoObraHora;
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "costoManoObraHora" = $1`,
      [VALOR_HORA],
    );

    await limpiarTodo();
    const a = await crearCuenta(CORREO_A, 'Ana', 'Cliente', '3751111111');
    tokenA = a.token;
    idA = a.id;
    await crearCuenta(CORREO_B, 'Beto', 'Cliente');
    const empleado = await crearCuenta(CORREO_EMPLEADO, 'Eli', 'Empleado');
    tokenEmpleado = empleado.token;
    idEmpleado = empleado.id;
    tokenAdmin = (await crearCuenta(CORREO_ADMIN, 'Vane', 'Administrador'))
      .token;

    const { body } = await http()
      .get('/api/solicitudes/opciones')
      .set(como(tokenA))
      .expect(200);
    precioCrema = body.cubiertas.find(
      (c: { valor: string }) => c.valor === 'Crema',
    ).precioPorKilo;
    productoMesa = body.mesaDulce[0];
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "costoManoObraHora" = $1`,
      [valorHoraAnterior],
    );
    await app.close();
  });

  beforeEach(async () => {
    await limpiarSolicitudes();
    correos = [];
    correosQueFallan = [];
  });

  describe('quién puede', () => {
    it('hace falta tener sesión', async () => {
      await http().get('/api/gestion-solicitudes').expect(401);
    });

    it('un cliente no puede entrar a la gestión', async () => {
      await gestion('', tokenA).expect(403);
    });

    it('el empleado y el Administrador sí', async () => {
      await gestion('', tokenEmpleado).expect(200);
      await gestion('', tokenAdmin).expect(200);
    });
  });

  describe('bandeja de solicitudes pendientes', () => {
    it('lista las pendientes en plazo, de la más antigua a la más nueva, con el tiempo que queda para responder', async () => {
      const primera = await solicitarTorta();
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "estado" = 'Rechazada' WHERE "id" = $1`,
        [primera.id],
      );
      const segunda = await solicitarTorta();
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "fechaSolicitud" = now() - interval '1 hour' WHERE "id" = $1`,
        [segunda.id],
      );

      const { body } = await gestion().expect(200);
      const fila = body.find((s: { id: string }) => s.id === segunda.id);

      expect(body.some((s: { id: string }) => s.id === primera.id)).toBe(false);
      expect(fila).toMatchObject({
        numeroSolicitud: segunda.numeroSolicitud,
        cliente: 'Ana Gestion',
        tipoPedidoEtiqueta: 'Torta personalizada',
      });
      // El plazo de respuesta es de 2 días: queda casi todo.
      expect(fila.minutosParaResponder).toBeGreaterThan(2 * 24 * 60 - 5);
    });

    it('el resumen cuenta las pendientes en plazo y dice cuándo vence la más urgente', async () => {
      const antes = (await gestion('/resumen').expect(200)).body.cantidad;
      const creada = await solicitarTorta();
      const vencerEn = (intervalo: string) =>
        dataSource.query(
          `UPDATE "solicitud_pedido_online" SET "fechaLimiteRespuesta" = now() + interval '${intervalo}' WHERE "id" = $1`,
          [creada.id],
        );
      await vencerEn('10 minutes');

      const { body } = await gestion('/resumen', tokenAdmin).expect(200);

      expect(body.cantidad).toBe(antes + 1);
      const minutos =
        (new Date(body.proximoVencimiento).getTime() - Date.now()) / 60_000;
      expect(minutos).toBeGreaterThan(8);
      expect(minutos).toBeLessThanOrEqual(10);

      // Una vencida ya no se puede responder: deja de contar.
      await vencerEn('-1 minute');
      const despues = await gestion('/resumen', tokenAdmin).expect(200);
      expect(despues.body.cantidad).toBe(antes);
    });

    it('el resumen también lo ve el empleado, pero no un cliente', async () => {
      await gestion('/resumen', tokenEmpleado).expect(200);
      await gestion('/resumen', tokenA).expect(403);
    });

    it('no muestra las vencidas', async () => {
      const creada = await solicitarTorta();
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "fechaLimiteRespuesta" = now() - interval '1 minute' WHERE "id" = $1`,
        [creada.id],
      );

      const { body } = await gestion().expect(200);

      expect(body.some((s: { id: string }) => s.id === creada.id)).toBe(false);
    });
  });

  describe('detalle de una solicitud', () => {
    it('muestra todo lo que pidió el cliente, su contacto, las imágenes y el precio base', async () => {
      const subida = await http()
        .post('/api/solicitudes/imagenes')
        .set(como(tokenA))
        .attach('imagen', PNG, { filename: 'a.png' })
        .expect(201);
      const creada = await solicitarTorta({ imagenes: [subida.body.ruta] });

      const { body } = await gestion(`/${creada.id}`).expect(200);

      expect(body).toMatchObject({
        numeroSolicitud: creada.numeroSolicitud,
        estado: 'Pendiente',
        cliente: 'Ana Gestion',
        contacto: { telefono: '3751111111', email: CORREO_A },
        cubierta: 'Crema',
        tematica: 'Unicornios',
        dedicatoria: 'Feliz cumple Sofi',
        pesoTotalKg: 3.5,
        porcionesTotales: 35,
        precioBaseTorta: 3.5 * precioCrema,
        requiereEstimacion: true,
        valorHora: VALOR_HORA,
        porcentajeSena: 50,
        puedeProcesarse: true,
        motivoNoProcesable: null,
      });
      expect(body.pisos).toHaveLength(2);
      expect(body.pisos[0]).toMatchObject({
        forma: 'Redonda',
        pesoKg: 2,
        porciones: 20,
      });
      expect(body.imagenes).toEqual([
        {
          ruta: subida.body.ruta,
          url: expect.stringContaining('token=firmado'),
        },
      ]);
    });

    it('una mesa dulce sola no requiere estimación y su precio sale del catálogo', async () => {
      const creada = await solicitarMesaDulce();

      const { body } = await gestion(`/${creada.id}`).expect(200);

      expect(body.requiereEstimacion).toBe(false);
      expect(body.precioBaseTorta).toBeNull();
      expect(body.subtotalMesaDulce).toBe(12 * productoMesa.precioUnidad);
    });

    it('una solicitud ya procesada o vencida se puede ver pero no procesar, y dice por qué', async () => {
      const creada = await solicitarTorta();
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "fechaLimiteRespuesta" = now() - interval '1 minute' WHERE "id" = $1`,
        [creada.id],
      );

      const vencida = await gestion(`/${creada.id}`).expect(200);
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "estado" = 'Rechazada' WHERE "id" = $1`,
        [creada.id],
      );
      const procesada = await gestion(`/${creada.id}`).expect(200);

      expect(vencida.body).toMatchObject({ puedeProcesarse: false });
      expect(vencida.body.motivoNoProcesable).toMatch(/Venció el plazo/);
      expect(procesada.body.motivoNoProcesable).toMatch(/ya fue procesada/);
    });

    it('una solicitud que no existe responde "no encontrada"', async () => {
      await gestion('/00000000-0000-4000-8000-000000000000').expect(404);
    });
  });

  describe('presupuesto (la estimación que se va cargando)', () => {
    it('suma al precio base el diseño, los insumos especiales y la mano de obra, y calcula la seña y el saldo', async () => {
      const creada = await solicitarTorta();

      const { body } = await presupuesto(creada.id, costosDeTorta).expect(200);

      const base = 3.5 * precioCrema;
      expect(body).toMatchObject({
        precioBaseTorta: base,
        costoDiseno: 8000,
        montoInsumosEspeciales: 5000,
        horasManoObra: 3,
        valorHora: VALOR_HORA,
        manoObra: 3 * VALOR_HORA,
        subtotalEstimacion: 8000 + 5000 + 3 * VALOR_HORA,
        total: base + 8000 + 5000 + 3 * VALOR_HORA,
        porcentajeSena: 50,
      });
      expect(body.sena).toBe(body.total / 2);
      expect(body.saldo).toBe(body.total / 2);
    });

    it('con una mesa dulce sola, el total sale de los productos', async () => {
      const creada = await solicitarMesaDulce();

      const { body } = await presupuesto(creada.id, {}).expect(200);

      expect(body.total).toBe(12 * productoMesa.precioUnidad);
      expect(body.manoObra).toBe(0);
    });

    it('sin horas de trabajo no calcula, y lo señala junto al campo', async () => {
      const creada = await solicitarTorta();

      const { body } = await presupuesto(creada.id, {
        costoDiseno: 1000,
      }).expect(422);

      expect(body.errores.horasManoObra[0]).toMatch(/horas de trabajo/);
    });

    it('si cobra insumos especiales hay que describirlos', async () => {
      const creada = await solicitarTorta();

      const { body } = await presupuesto(creada.id, {
        horasManoObra: 2,
        montoInsumosEspeciales: 3000,
      }).expect(422);

      expect(body.errores.descripcionInsumosEspeciales).toHaveLength(1);
    });

    it.each([
      ['costoDiseno', { costoDiseno: -1, horasManoObra: 2 }],
      [
        'montoInsumosEspeciales',
        { montoInsumosEspeciales: -5, horasManoObra: 2 },
      ],
      ['horasManoObra', { horasManoObra: 0 }],
      ['horasManoObra', { horasManoObra: -2 }],
    ])(
      'un valor inválido en %s se señala junto al campo',
      async (campo, datos) => {
        const creada = await solicitarTorta();

        const { body } = await presupuesto(creada.id, datos).expect(400);

        expect(body.errores[campo]).toHaveLength(1);
      },
    );

    it('si todavía no está cargado el valor de la hora, avisa que lo tiene que cargar el Administrador', async () => {
      const creada = await solicitarTorta();
      await dataSource.query(
        `UPDATE "configuracion_sistema" SET "costoManoObraHora" = 0`,
      );

      try {
        const { body } = await presupuesto(creada.id, costosDeTorta).expect(
          409,
        );

        expect(body.erroresGenerales[0]).toMatch(/valor de la hora de trabajo/);
      } finally {
        await dataSource.query(
          `UPDATE "configuracion_sistema" SET "costoManoObraHora" = $1`,
          [VALOR_HORA],
        );
      }
    });
  });

  describe('confirmar una solicitud', () => {
    it('crea el pedido pendiente de seña con los datos de la solicitud, la estimación y el plazo para pagar', async () => {
      const creada = await solicitarTorta();
      const { body: previo } = await presupuesto(
        creada.id,
        costosDeTorta,
      ).expect(200);

      const { body } = await confirmar(creada.id, {
        ...costosDeTorta,
        notaParaCliente: 'Te recomiendo cubierta pastel',
      }).expect(200);

      expect(body).toMatchObject({
        numeroPedido: expect.any(Number),
        total: previo.total,
        montoSena: previo.sena,
        correoEnviado: true,
      });
      const [pedido] = await dataSource.query(
        `SELECT p.*, e."nombre" AS "estadoNombre" FROM "pedido" p
         JOIN "estado_pedido" e ON e."id" = p."estadoId" WHERE p."id" = $1`,
        [body.pedidoId],
      );
      expect(pedido).toMatchObject({
        estadoNombre: 'PendienteDeSena',
        canalOrigen: 'Online',
        tipoPedido: 'Torta',
        cubierta: 'Crema',
        tematica: 'Unicornios',
        dedicatoria: 'Feliz cumple Sofi',
        notaParaCliente: 'Te recomiendo cubierta pastel',
        clienteId: idA,
        solicitudId: creada.id,
      });
      expect(Number(pedido.montoTotal)).toBe(previo.total);
      expect(Number(pedido.montoSena)).toBe(previo.sena);
      expect(Number(pedido.porcentajeSena)).toBe(50);
      // La seña se paga dentro de las 48 horas.
      const horas =
        (new Date(pedido.fechaLimiteSena).getTime() -
          new Date(pedido.fechaPedido).getTime()) /
        3_600_000;
      expect(horas).toBe(48);
      expect(pedido.fechaAcreditacionSena).toBeNull();
    });

    it('copia los pisos al pedido y guarda la estimación con el valor de la hora aplicado y quién la hizo', async () => {
      const creada = await solicitarTorta();

      const { body } = await confirmar(creada.id, costosDeTorta).expect(200);

      const pisos = await dataSource.query(
        `SELECT "numeroPiso", "forma", "pesoKg" FROM "piso_torta" WHERE "pedidoId" = $1 ORDER BY "numeroPiso"`,
        [body.pedidoId],
      );
      expect(
        pisos.map((p: { numeroPiso: number; pesoKg: string }) => [
          p.numeroPiso,
          Number(p.pesoKg),
        ]),
      ).toEqual([
        [1, 2],
        [2, 1.5],
      ]);
      // Los pisos de la solicitud siguen en su lugar.
      const deLaSolicitud = await dataSource.query(
        `SELECT count(*)::int AS n FROM "piso_torta" WHERE "solicitudId" = $1`,
        [creada.id],
      );
      expect(deLaSolicitud[0].n).toBe(2);
      const [estimacion] = await dataSource.query(
        `SELECT * FROM "estimacion_costo_torta" WHERE "pedidoId" = $1`,
        [body.pedidoId],
      );
      const [usuarioDelEmpleado] = await dataSource.query(
        `SELECT "id" FROM "usuario" WHERE "personaId" = $1`,
        [idEmpleado],
      );
      expect(estimacion).toMatchObject({
        descripcionInsumosEspeciales: 'Topper de acrílico',
        usuarioId: usuarioDelEmpleado.id,
      });
      expect(Number(estimacion.costoDiseno)).toBe(8000);
      expect(Number(estimacion.montoInsumosEspeciales)).toBe(5000);
      expect(Number(estimacion.horasManoObra)).toBe(3);
      expect(Number(estimacion.valorHoraAplicado)).toBe(VALOR_HORA);
    });

    it('marca la solicitud como confirmada por quien la confirmó, y registra el primer estado del pedido', async () => {
      const creada = await solicitarTorta();

      const { body } = await confirmar(
        creada.id,
        costosDeTorta,
        tokenAdmin,
      ).expect(200);

      const [solicitud] = await dataSource.query(
        `SELECT "estado", "procesadaPorId", "fechaProcesamiento" FROM "solicitud_pedido_online" WHERE "id" = $1`,
        [creada.id],
      );
      expect(solicitud.estado).toBe('Confirmada');
      expect(solicitud.procesadaPorId).not.toBeNull();
      expect(solicitud.fechaProcesamiento).not.toBeNull();
      const cambios = await dataSource.query(
        `SELECT e."nombre", c."usuarioId" FROM "cambio_estado_pedido" c
         JOIN "estado_pedido" e ON e."id" = c."estadoId" WHERE c."pedidoId" = $1`,
        [body.pedidoId],
      );
      expect(cambios).toEqual([
        { nombre: 'PendienteDeSena', usuarioId: solicitud.procesadaPorId },
      ]);
    });

    it('le avisa al cliente por correo con el total, la seña, el plazo y la nota, y que la seña no se reintegra', async () => {
      const creada = await solicitarTorta();

      const { body } = await confirmar(creada.id, {
        ...costosDeTorta,
        notaParaCliente: 'Gracias por elegirnos',
      }).expect(200);

      const alCliente = correos.filter((c) => c.para === CORREO_A);
      expect(alCliente).toHaveLength(1);
      expect(alCliente[0].asunto).toContain(`N° ${creada.numeroSolicitud}`);
      expect(alCliente[0].texto).toContain(`pedido N° ${body.numeroPedido}`);
      expect(alCliente[0].texto).toContain('Gracias por elegirnos');
      expect(alCliente[0].texto).toContain(
        'La seña no se reintegra en caso de cancelación.',
      );
      expect(alCliente[0].texto).toContain('/mis-pedidos');
    });

    it('una mesa dulce sola se confirma sin estimación, con el total del catálogo', async () => {
      const creada = await solicitarMesaDulce();

      const { body } = await confirmar(creada.id, {}).expect(200);

      expect(body.total).toBe(12 * productoMesa.precioUnidad);
      expect(body.montoSena).toBe(body.total / 2);
      const estimaciones = await dataSource.query(
        `SELECT count(*)::int AS n FROM "estimacion_costo_torta" WHERE "pedidoId" = $1`,
        [body.pedidoId],
      );
      const detalles = await dataSource.query(
        `SELECT "cantidad", "precioUnitario" FROM "detalle_pedido" WHERE "pedidoId" = $1`,
        [body.pedidoId],
      );
      expect(estimaciones[0].n).toBe(0);
      expect(detalles).toEqual([
        { cantidad: 12, precioUnitario: expect.any(String) },
      ]);
      expect(Number(detalles[0].precioUnitario)).toBe(
        productoMesa.precioUnidad,
      );
    });

    it('una solicitud no se puede confirmar dos veces', async () => {
      const creada = await solicitarTorta();
      await confirmar(creada.id, costosDeTorta).expect(200);

      const { body } = await confirmar(creada.id, costosDeTorta).expect(409);

      expect(body.erroresGenerales[0]).toMatch(/ya fue procesada/);
    });

    it('si dos operadores confirman a la vez, solo uno lo logra y se crea un solo pedido', async () => {
      const creada = await solicitarTorta();

      const respuestas = await Promise.all([
        confirmar(creada.id, costosDeTorta, tokenEmpleado),
        confirmar(creada.id, costosDeTorta, tokenAdmin),
      ]);

      expect(respuestas.map((r) => r.status).sort((x, y) => x - y)).toEqual([
        200, 409,
      ]);
      const pedidos = await dataSource.query(
        `SELECT count(*)::int AS n FROM "pedido" WHERE "solicitudId" = $1`,
        [creada.id],
      );
      expect(pedidos[0].n).toBe(1);
    });

    it('no confirma una solicitud cuyo plazo de respuesta ya venció', async () => {
      const creada = await solicitarTorta();
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "fechaLimiteRespuesta" = now() - interval '1 minute' WHERE "id" = $1`,
        [creada.id],
      );

      const { body } = await confirmar(creada.id, costosDeTorta).expect(409);

      expect(body.erroresGenerales[0]).toMatch(/Venció el plazo/);
    });

    it('exige las horas de trabajo y la descripción de los insumos, junto al campo', async () => {
      const creada = await solicitarTorta();

      const sinHoras = await confirmar(creada.id, { costoDiseno: 100 }).expect(
        422,
      );
      const sinDescripcion = await confirmar(creada.id, {
        horasManoObra: 1,
        montoInsumosEspeciales: 500,
      }).expect(422);

      expect(sinHoras.body.errores.horasManoObra).toHaveLength(1);
      expect(
        sinDescripcion.body.errores.descripcionInsumosEspeciales,
      ).toHaveLength(1);
      expect(await estadoDeSolicitud(creada.id)).toBe('Pendiente');
    });

    it('la nota para el cliente tiene hasta 500 caracteres', async () => {
      const creada = await solicitarTorta();

      const { body } = await confirmar(creada.id, {
        ...costosDeTorta,
        notaParaCliente: 'x'.repeat(501),
      }).expect(400);

      expect(body.errores.notaParaCliente).toEqual([
        'Usá hasta 500 caracteres.',
      ]);
    });

    it('si la fecha de retiro ya no cumple la anticipación mínima, bloquea y dice que hay que rechazarla', async () => {
      const creada = await solicitarTorta();
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "fechaRetiroSolicitada" = now() + interval '1 day' WHERE "id" = $1`,
        [creada.id],
      );

      const { body } = await confirmar(creada.id, costosDeTorta).expect(409);

      expect(body.erroresGenerales[0]).toMatch(
        /anticipación mínima.*Rechazá la solicitud/,
      );
      expect(await estadoDeSolicitud(creada.id)).toBe('Pendiente');
    });

    it('si la fecha de retiro cae en un período no laborable, bloquea', async () => {
      const creada = await solicitarTorta();
      const dia = (
        await dataSource.query(
          `SELECT to_char("fechaRetiroSolicitada" AT TIME ZONE 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD') AS d FROM "solicitud_pedido_online" WHERE "id" = $1`,
          [creada.id],
        )
      )[0].d;
      const [{ id }] = await dataSource.query(
        `INSERT INTO "periodo_no_laborable" ("fechaDesde", "fechaHasta", "motivo") VALUES ($1, $1, 'Prueba e2e') RETURNING "id"`,
        [dia],
      );

      try {
        const { body } = await confirmar(creada.id, costosDeTorta).expect(409);

        expect(body.erroresGenerales[0]).toMatch(/período no laborable/);
      } finally {
        await dataSource.query(
          `DELETE FROM "periodo_no_laborable" WHERE "id" = $1`,
          [id],
        );
      }
    });

    it('si un producto de la mesa dulce se desactivó, bloquea e informa cuál', async () => {
      const creada = await solicitarMesaDulce();
      await dataSource.query(
        `UPDATE "producto" SET "activo" = false WHERE "id" = $1`,
        [productoMesa.productoId],
      );

      try {
        const { body } = await confirmar(creada.id, {}).expect(409);

        expect(body.erroresGenerales[0]).toContain(productoMesa.nombre);
        expect(body.erroresGenerales[0]).toMatch(/Rechazá la solicitud/);
      } finally {
        await dataSource.query(
          `UPDATE "producto" SET "activo" = true WHERE "id" = $1`,
          [productoMesa.productoId],
        );
      }
    });

    it('si la cuenta del cliente ya no está activa, no se puede confirmar', async () => {
      const creada = await solicitarTorta();
      await dataSource.query(
        `UPDATE "cliente" SET "estado" = 'Inactivo' WHERE "id" = $1`,
        [idA],
      );

      try {
        const { body } = await confirmar(creada.id, costosDeTorta).expect(409);

        expect(body.erroresGenerales[0]).toMatch(
          /cuenta del cliente no está activa/,
        );
      } finally {
        await dataSource.query(
          `UPDATE "cliente" SET "estado" = 'Activo' WHERE "id" = $1`,
          [idA],
        );
      }
    });

    it('si falla el correo, el pedido queda confirmado igual y se le avisa al Administrador para que llame al cliente', async () => {
      const creada = await solicitarTorta();
      correosQueFallan = [CORREO_A];

      const { body } = await confirmar(creada.id, costosDeTorta).expect(200);

      expect(body.correoEnviado).toBe(false);
      expect(await estadoDeSolicitud(creada.id)).toBe('Confirmada');
      const alAdministrador = correos.filter(
        (c) =>
          c.para === CORREO_ADMIN && !c.asunto.startsWith('Nueva solicitud'),
      );
      expect(alAdministrador).toHaveLength(1);
      expect(alAdministrador[0].asunto).toContain('Ana Gestion');
      expect(alAdministrador[0].texto).toContain('3751111111');
    });

    it('con el pedido en curso, el cliente no puede enviar otra solicitud', async () => {
      const creada = await solicitarTorta();
      await confirmar(creada.id, costosDeTorta).expect(200);
      const retiro = await primerRetiro('Torta');

      const { body } = await http()
        .post('/api/solicitudes')
        .set(como(tokenA))
        .send({
          tipoPedido: 'Torta',
          cubierta: 'Crema',
          pisos: [piso()],
          fecha: retiro.fecha,
          hora: retiro.hora,
        })
        .expect(409);

      expect(body.erroresGenerales[0]).toMatch(/pedido personalizado en curso/);
    });

    it('un cliente no puede confirmar solicitudes', async () => {
      const creada = await solicitarTorta();

      await confirmar(creada.id, costosDeTorta, tokenA).expect(403);
    });
  });

  describe('rechazar una solicitud', () => {
    it('la rechaza con el motivo, guarda quién y cuándo, y le avisa al cliente por correo', async () => {
      const creada = await solicitarTorta();

      const { body } = await rechazar(creada.id, {
        motivo: 'FechaNoDisponible',
        mensaje: 'Ese día tenemos el local cerrado',
      }).expect(200);

      expect(body.correoEnviado).toBe(true);
      const [solicitud] = await dataSource.query(
        `SELECT "estado", "motivoRechazo", "mensajeRechazo", "procesadaPorId", "fechaProcesamiento" FROM "solicitud_pedido_online" WHERE "id" = $1`,
        [creada.id],
      );
      expect(solicitud).toMatchObject({
        estado: 'Rechazada',
        motivoRechazo: 'Fecha no disponible',
        mensajeRechazo: 'Ese día tenemos el local cerrado',
      });
      expect(solicitud.procesadaPorId).not.toBeNull();
      const alCliente = correos.filter((c) => c.para === CORREO_A);
      expect(alCliente).toHaveLength(1);
      expect(alCliente[0].texto).toContain('Motivo: Fecha no disponible');
      expect(alCliente[0].texto).toContain('Ese día tenemos el local cerrado');
      expect(alCliente[0].texto).toContain('No se te cobró nada');
    });

    it('no crea ningún pedido', async () => {
      const creada = await solicitarTorta();

      await rechazar(creada.id, { motivo: 'DatosInsuficientes' }).expect(200);

      const pedidos = await dataSource.query(
        `SELECT count(*)::int AS n FROM "pedido" WHERE "solicitudId" = $1`,
        [creada.id],
      );
      expect(pedidos[0].n).toBe(0);
    });

    it('el cliente ve el motivo en Mis Pedidos y puede enviar una solicitud nueva', async () => {
      const creada = await solicitarTorta();
      await rechazar(creada.id, {
        motivo: 'DisenoNoRealizable',
        mensaje: 'No hacemos ese diseño',
      }).expect(200);

      const { body } = await http()
        .get('/api/mis-pedidos')
        .set(como(tokenA))
        .expect(200);
      const nueva = await solicitarTorta();

      expect(body[0]).toMatchObject({
        estado: 'Rechazada',
        mensaje: 'Diseño o ingredientes no realizables. No hacemos ese diseño',
      });
      expect(nueva.estado).toBe('Pendiente');
    });

    it('con el motivo "Otro", el mensaje es obligatorio', async () => {
      const creada = await solicitarTorta();

      const sinMensaje = await rechazar(creada.id, { motivo: 'Otro' }).expect(
        422,
      );
      const conMensaje = await rechazar(creada.id, {
        motivo: 'Otro',
        mensaje: 'Estamos de vacaciones',
      }).expect(200);

      expect(sinMensaje.body.errores.mensaje).toHaveLength(1);
      expect(conMensaje.body.correoEnviado).toBe(true);
    });

    it('hay que elegir uno de los motivos, y el mensaje tiene hasta 500 caracteres', async () => {
      const creada = await solicitarTorta();

      const sinMotivo = await rechazar(creada.id, {}).expect(400);
      const motivoInventado = await rechazar(creada.id, {
        motivo: 'Porque sí',
      }).expect(400);
      const largo = await rechazar(creada.id, {
        motivo: 'Otro',
        mensaje: 'x'.repeat(501),
      }).expect(400);

      expect(sinMotivo.body.errores.motivo).toEqual([
        'Elegí el motivo del rechazo.',
      ]);
      expect(motivoInventado.body.errores.motivo).toHaveLength(1);
      expect(largo.body.errores.mensaje).toEqual(['Usá hasta 500 caracteres.']);
      expect(await estadoDeSolicitud(creada.id)).toBe('Pendiente');
    });

    it('una solicitud ya procesada o vencida no se rechaza', async () => {
      const creada = await solicitarTorta();
      await rechazar(creada.id, { motivo: 'FechaNoDisponible' }).expect(200);
      const otra = await solicitarTorta();
      await dataSource.query(
        `UPDATE "solicitud_pedido_online" SET "fechaLimiteRespuesta" = now() - interval '1 minute' WHERE "id" = $1`,
        [otra.id],
      );

      const repetida = await rechazar(creada.id, {
        motivo: 'FechaNoDisponible',
      }).expect(409);
      const vencida = await rechazar(otra.id, {
        motivo: 'FechaNoDisponible',
      }).expect(409);

      expect(repetida.body.erroresGenerales[0]).toMatch(/ya fue procesada/);
      expect(vencida.body.erroresGenerales[0]).toMatch(/Venció el plazo/);
    });

    it('si falla el correo, queda rechazada igual y se le avisa al Administrador', async () => {
      const creada = await solicitarTorta();
      correosQueFallan = [CORREO_A];

      const { body } = await rechazar(creada.id, {
        motivo: 'FechaNoDisponible',
      }).expect(200);

      expect(body.correoEnviado).toBe(false);
      expect(await estadoDeSolicitud(creada.id)).toBe('Rechazada');
      expect(
        correos.filter(
          (c) =>
            c.para === CORREO_ADMIN && !c.asunto.startsWith('Nueva solicitud'),
        ),
      ).toHaveLength(1);
    });
  });

  describe('parámetros: valor de la hora de trabajo', () => {
    it('solo el Administrador los ve y los cambia', async () => {
      await http()
        .get('/api/configuracion')
        .set(como(tokenEmpleado))
        .expect(403);
      await http().get('/api/configuracion').set(como(tokenA)).expect(403);
      const { body } = await http()
        .get('/api/configuracion')
        .set(como(tokenAdmin))
        .expect(200);

      expect(valoresDe(body)).toMatchObject({
        costoManoObraHora: VALOR_HORA,
        plazoRespuestaDias: 2,
        plazoPagoSenaHoras: 48,
        porcentajeSenaDefecto: 50,
        anticipacionMinimaTortaDias: 4,
      });
    });

    it('el Administrador cambia el valor de la hora y las estimaciones nuevas lo usan', async () => {
      const creada = await solicitarTorta();

      try {
        const { body } = await http()
          .patch('/api/configuracion')
          .set(como(tokenAdmin))
          .send({ costoManoObraHora: 5000 })
          .expect(200);
        const estimado = await presupuesto(creada.id, {
          horasManoObra: 2,
        }).expect(200);

        expect(valoresDe(body).costoManoObraHora).toBe(5000);
        expect(estimado.body.manoObra).toBe(10000);
      } finally {
        await dataSource.query(
          `UPDATE "configuracion_sistema" SET "costoManoObraHora" = $1`,
          [VALOR_HORA],
        );
      }
    });

    it('devuelve todos los parámetros con su explicación, su unidad y el rango permitido', async () => {
      const { body } = await http()
        .get('/api/configuracion')
        .set(como(tokenAdmin))
        .expect(200);

      expect(body).toHaveLength(19);
      expect(
        body.find((p: { clave: string }) => p.clave === 'horasTrabajoPorDia'),
      ).toMatchObject({
        grupo: 'Precios y producción',
        etiqueta: 'Horas de trabajo por día',
        unidad: 'horas',
        entero: true,
        minimo: 1,
        maximo: 24,
        valor: 8,
      });
      // Mientras el Administrador no lo habilite, el Empleado no puede dar descuentos.
      const [columna] = await dataSource.query(
        `SELECT "column_default" FROM "information_schema"."columns"
         WHERE "table_name" = 'configuracion_sistema'
           AND "column_name" = 'porcentajeDescuentoMaximoEmpleado'`,
      );
      expect(
        Number(String(columna.column_default).replace(/[^0-9.]/g, '')),
      ).toBe(0);
      for (const parametro of body) {
        expect(parametro.descripcion.length).toBeGreaterThan(10);
      }
    });

    it('la anticipación máxima muestra el rango de cada tipo y ninguna mínima puede superarla', async () => {
      // Los valores son los que tenga configurados el negocio en esta base.
      const { body } = await http()
        .get('/api/configuracion')
        .set(como(tokenAdmin))
        .expect(200);
      const valores = valoresDe(body);
      const maxima = valores.anticipacionMaximaDias;
      const nota = (clave: string) =>
        body.find((p: { clave: string }) => p.clave === clave).nota;
      for (const { clave } of ANTICIPACIONES_MINIMAS) {
        expect(nota(clave)).toBe(rangoDeAnticipacion(valores[clave], maxima));
      }
      expect(nota('anticipacionMaximaDias')).toMatch(
        /^Rango para pedir: solo torta, .+; solo mesa dulce, .+; torta con mesa dulce, .+\.$/,
      );

      const minimaDeMas = await http()
        .patch('/api/configuracion')
        .set(como(tokenAdmin))
        .send({ anticipacionMinimaMesaDulceDias: maxima + 1 })
        .expect(422);
      expect(minimaDeMas.body.errores).toEqual({
        anticipacionMinimaMesaDulceDias: [
          `No puede superar la anticipación máxima (${maxima} días).`,
        ],
      });
      // Con una máxima de 1 día, la primera mínima que la supera es la que se nombra.
      const primeraQueSupera = ANTICIPACIONES_MINIMAS.find(
        (m) => valores[m.clave] > 1,
      )!;
      const maximaDeMenos = await http()
        .patch('/api/configuracion')
        .set(como(tokenAdmin))
        .send({ anticipacionMaximaDias: 1 })
        .expect(422);
      expect(maximaDeMenos.body.errores).toEqual({
        anticipacionMaximaDias: [
          `No puede ser menor que la anticipación mínima de ${primeraQueSupera.tipo} (${valores[primeraQueSupera.clave]} días).`,
        ],
      });
      const [sinCambios] = await dataSource.query(
        `SELECT "anticipacionMinimaMesaDulceDias" AS minima, "anticipacionMaximaDias" AS maxima FROM "configuracion_sistema"`,
      );
      expect(sinCambios).toEqual({
        minima: valores.anticipacionMinimaMesaDulceDias,
        maxima,
      });
    });

    it('los plazos de cancelación: la torta en horas (1 a 168) y las mesas dulces en días (1 a 60)', async () => {
      const { body } = await http()
        .get('/api/configuracion')
        .set(como(tokenAdmin))
        .expect(200);
      expect(valoresDe(body)).toMatchObject({
        plazoCancelacionTortaHoras: 24,
        plazoCancelacionMesaDulceDias: 4,
        plazoCancelacionTortaMesaDulceDias: 7,
      });

      const rechazo = await http()
        .patch('/api/configuracion')
        .set(como(tokenAdmin))
        .send({
          plazoCancelacionTortaHoras: 0,
          plazoCancelacionMesaDulceDias: 61,
          plazoCancelacionTortaMesaDulceDias: 2.5,
        })
        .expect(400);
      expect(rechazo.body.errores).toMatchObject({
        plazoCancelacionTortaHoras: ['Ingresá un valor entre 1 y 168.'],
        plazoCancelacionMesaDulceDias: ['Ingresá un valor entre 1 y 60.'],
        plazoCancelacionTortaMesaDulceDias: ['Ingresá un número entero.'],
      });
    });

    it('cambia varios parámetros a la vez y deja los demás como estaban', async () => {
      const antes = valoresDe(
        (await http().get('/api/configuracion').set(como(tokenAdmin))).body,
      );

      try {
        const { body } = await http()
          .patch('/api/configuracion')
          .set(como(tokenAdmin))
          .send({
            horasTrabajoPorDia: 6,
            porcentajeDescuentoMaximoEmpleado: 12.5,
            plazoPagoSenaHoras: 24,
          })
          .expect(200);

        expect(valoresDe(body)).toEqual({
          ...antes,
          horasTrabajoPorDia: 6,
          porcentajeDescuentoMaximoEmpleado: 12.5,
          plazoPagoSenaHoras: 24,
        });
        // Quedó guardado: una lectura nueva lo devuelve igual.
        const leido = await http()
          .get('/api/configuracion')
          .set(como(tokenAdmin))
          .expect(200);
        expect(valoresDe(leido.body).horasTrabajoPorDia).toBe(6);
      } finally {
        await dataSource.query(
          `UPDATE "configuracion_sistema" SET "horasTrabajoPorDia" = $1, "porcentajeDescuentoMaximoEmpleado" = $2, "plazoPagoSenaHoras" = $3`,
          [
            antes.horasTrabajoPorDia,
            antes.porcentajeDescuentoMaximoEmpleado,
            antes.plazoPagoSenaHoras,
          ],
        );
      }
    });

    it('rechaza cada valor fuera de rango junto a su campo y no cambia nada', async () => {
      const antes = (
        await http().get('/api/configuracion').set(como(tokenAdmin))
      ).body;

      const { body } = await http()
        .patch('/api/configuracion')
        .set(como(tokenAdmin))
        .send({
          horasTrabajoPorDia: 25,
          porcentajeDescuentoMaximoEmpleado: 101,
          capacidadMaxSemanal: 2.5,
          porcentajeSenaDefecto: 0,
          plazoRespuestaDias: '3',
        })
        .expect(400);

      expect(body.errores).toEqual({
        horasTrabajoPorDia: ['Ingresá un valor entre 1 y 24.'],
        porcentajeDescuentoMaximoEmpleado: ['Ingresá un valor entre 0 y 100.'],
        capacidadMaxSemanal: ['Ingresá un número entero.'],
        porcentajeSenaDefecto: ['Ingresá un valor entre 1 y 100.'],
        plazoRespuestaDias: ['Ingresá un número entero.'],
      });
      const despues = (
        await http().get('/api/configuracion').set(como(tokenAdmin))
      ).body;
      expect(despues).toEqual(antes);
    });

    it('rechaza un pedido sin ningún parámetro y los campos que no existen', async () => {
      const vacio = await http()
        .patch('/api/configuracion')
        .set(como(tokenAdmin))
        .send({})
        .expect(400);
      const desconocido = await http()
        .patch('/api/configuracion')
        .set(como(tokenAdmin))
        .send({ campoInventado: 1 })
        .expect(400);

      expect(vacio.body.erroresGenerales).toEqual([
        'Indicá al menos un parámetro para cambiar.',
      ]);
      expect(desconocido.body.errores.campoInventado).toBeDefined();
    });

    it('un empleado no puede cambiarlo, y un valor negativo se rechaza junto al campo', async () => {
      await http()
        .patch('/api/configuracion')
        .set(como(tokenEmpleado))
        .send({ costoManoObraHora: 5000 })
        .expect(403);
      const { body } = await http()
        .patch('/api/configuracion')
        .set(como(tokenAdmin))
        .send({ costoManoObraHora: -1 })
        .expect(400);

      expect(body.errores.costoManoObraHora).toEqual([
        'Ingresá un valor entre 0 y 9.999.999.',
      ]);
    });
  });

  /** Los parámetros que devuelve la API, como un mapa clave → valor. */
  function valoresDe(
    parametros: { clave: string; valor: number }[],
  ): Record<string, number> {
    return Object.fromEntries(parametros.map((p) => [p.clave, p.valor]));
  }

  async function estadoDeSolicitud(id: string): Promise<string> {
    return (
      await dataSource.query(
        `SELECT "estado" FROM "solicitud_pedido_online" WHERE "id" = $1`,
        [id],
      )
    )[0].estado;
  }
});
