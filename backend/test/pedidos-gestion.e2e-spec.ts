import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { fechaLocalISO, instanteLocal } from '../src/common/utils/fechas';
import { configuracionSeed } from '../src/database/seeds/configuracion.seed';
import { estadosPedidoSeed } from '../src/database/seeds/estados-pedido.seed';
import { mediosPagoSeed } from '../src/database/seeds/medios-pago.seed';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import { CambioEstadoPedido } from '../src/modules/pedidos-produccion/pedidos/entities/cambio-estado-pedido.entity';
import {
  EstadoPedido,
  NombreEstadoPedido,
} from '../src/modules/pedidos-produccion/pedidos/entities/estado-pedido.entity';
import {
  CanalOrigenPedido,
  Pedido,
} from '../src/modules/pedidos-produccion/pedidos/entities/pedido.entity';
import {
  EstadoOrdenDeProduccion,
  OrdenDeProduccion,
} from '../src/modules/pedidos-produccion/produccion/entities/orden-de-produccion.entity';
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
const APELLIDO = 'Gestionprueba';
const CLAVE = 'Clave2026';
const CORREO_EMPLEADO = 'gestion.empleado.e2e@sweetvg.test';
const CORREO_ADMIN = 'gestion.admin.e2e@sweetvg.test';
const HORA = 3_600_000;

describe('Modificar, cancelar y producir pedidos desde el panel (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenEmpleado: string;
  let tokenAdmin: string;
  let usuarioEmpleadoId: string;
  let clienteId: string;
  /** Dos retiros posibles para una torta, según el horario de atención. */
  let retiros: { fecha: string; hora: string }[];

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarPedidos() {
    const pedidos = `SELECT "id" FROM "pedido" WHERE "clienteId" IN (${personas})`;
    for (const tabla of [
      'pago',
      'cambio_estado_pedido',
      'orden_de_produccion',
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

  /** Un pedido de torta con su orden de producción, en el estado pedido. */
  async function crearPedido(
    estado: NombreEstadoPedido,
    acreditada = new Date(),
    tipo: TipoPedido = TipoPedido.Torta,
  ): Promise<string> {
    const pedido = await dataSource.getRepository(Pedido).save({
      fechaPedido: new Date(),
      fechaEntregaComprometida: new Date('2031-05-10T15:00:00Z'),
      canalOrigen: CanalOrigenPedido.Presencial,
      tipoPedido: tipo,
      cubierta: tipo === TipoPedido.MesaDulce ? null : 'Crema',
      tematica: 'Dinosaurios',
      dedicatoria: tipo === TipoPedido.MesaDulce ? null : 'Feliz cumple',
      notasProduccion: null,
      imagenesReferencia: [],
      montoTotal: 40000,
      porcentajeSena: 50,
      // El plazo que el pedido guarda al crearse (los valores por defecto).
      plazoCancelacionHoras: {
        Torta: 24,
        MesaDulce: 96,
        TortaConMesaDulce: 168,
      }[tipo],
      montoSena: 20000,
      fechaLimiteSena: null,
      fechaAcreditacionSena: acreditada,
      notaParaCliente: null,
      motivoCancelacion: null,
      cliente: { id: clienteId },
      estado: await dataSource
        .getRepository(EstadoPedido)
        .findOneByOrFail({ nombre: estado }),
    });
    await dataSource.getRepository(OrdenDeProduccion).save({
      fechaCreacion: new Date(),
      fechaInicioSugerida: '2031-05-08',
      tiempoEstimadoDias: 1,
      ajusteManual: 0,
      pedido: { id: pedido.id },
    });
    return pedido.id;
  }

  /** Registra un pago ya acreditado del pedido. */
  async function pagar(pedidoId: string, monto: number, tipo: TipoPago) {
    await dataSource.getRepository(Pago).save({
      monto,
      fechaHora: new Date(),
      tipo,
      estado: EstadoPago.Completado,
      comprobante: null,
      idOperacionExterno: null,
      montoRecibido: null,
      medioPago: await dataSource
        .getRepository(MedioPago)
        .findOneByOrFail({ nombre: NombreMedioPago.Efectivo }),
      pedido: { id: pedidoId },
    });
  }

  const avanzar = (id: string, estadoVisto: string) =>
    http()
      .post(`/api/pedidos/${id}/avanzar`)
      .set(como(tokenEmpleado))
      .send({ estadoVisto });

  const modificar = (id: string, datos: Record<string, unknown>) =>
    http().patch(`/api/pedidos/${id}`).set(como(tokenEmpleado)).send(datos);
  const cancelar = (id: string, datos: Record<string, unknown>) =>
    http()
      .post(`/api/pedidos/${id}/cancelar`)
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
    await estadosPedidoSeed.ejecutar(dataSource);
    await mediosPagoSeed.ejecutar(dataSource);

    await limpiarTodo();
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: 'Empleado' });
    const empleado = await dataSource.getRepository(Persona).save({
      nombre: 'Ema',
      apellido: APELLIDO,
      telefono: null,
      email: CORREO_EMPLEADO,
    });
    usuarioEmpleadoId = (
      await dataSource.getRepository(Usuario).save({
        persona: empleado,
        rol,
        contrasena: await hashearContrasena(CLAVE),
        activo: true,
      })
    ).id;
    await dataSource
      .getRepository(Empleado)
      .save({ id: empleado.id, fechaAlta: '2026-01-01', primerLogin: false });
    tokenEmpleado = (
      await http()
        .post('/api/auth/panel/login')
        .send({ email: CORREO_EMPLEADO, contrasena: CLAVE })
        .expect(200)
    ).body.token as string;

    const admin = await dataSource.getRepository(Persona).save({
      nombre: 'Vane',
      apellido: APELLIDO,
      telefono: null,
      email: CORREO_ADMIN,
    });
    await dataSource.getRepository(Usuario).save({
      persona: admin,
      rol: await dataSource
        .getRepository(Rol)
        .findOneByOrFail({ nombre: 'Administrador' }),
      contrasena: await hashearContrasena(CLAVE),
      activo: true,
    });
    await dataSource
      .getRepository(Empleado)
      .save({ id: admin.id, fechaAlta: '2026-01-01', primerLogin: false });
    tokenAdmin = (
      await http()
        .post('/api/auth/panel/login')
        .send({ email: CORREO_ADMIN, contrasena: CLAVE })
        .expect(200)
    ).body.token as string;

    const cliente = await dataSource.getRepository(Persona).save({
      nombre: 'Rocío',
      apellido: APELLIDO,
      telefono: '3757000001',
      email: null,
    });
    await dataSource.getRepository(Cliente).save({
      id: cliente.id,
      estado: 'Activo',
      fechaRegistro: '2026-01-01',
      canalAlta: 'Presencial',
    });
    clienteId = cliente.id;

    const { body } = await http()
      .get('/api/pedidos-presenciales/horarios-retiro')
      .query({ tipo: 'Torta' })
      .set(como(tokenEmpleado))
      .expect(200);
    retiros = (body.dias as { fecha: string; horas: string[] }[])
      .filter((d) => d.horas.length > 0)
      .slice(0, 2)
      .map((d) => ({ fecha: d.fecha, hora: d.horas[0] }));
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  beforeEach(() => limpiarPedidos());

  describe('Modificar Pedido', () => {
    it('en un pedido señado cambia la fecha, el diseño y las notas, y reprograma la orden', async () => {
      const id = await crearPedido(NombreEstadoPedido.Senado);

      const { body } = await modificar(id, {
        estadoVisto: 'Senado',
        ...retiros[1],
        tematica: 'Unicornios',
        dedicatoria: '',
        notasProduccion: 'Sin nueces',
      }).expect(200);

      expect(body.diseno).toMatchObject({
        tematica: 'Unicornios',
        dedicatoria: null,
      });
      expect(body.control.notasProduccion).toBe('Sin nueces');
      expect(body.control.retiro).toEqual(retiros[1]);
      const orden = await dataSource
        .getRepository(OrdenDeProduccion)
        .findOneByOrFail({ pedido: { id } });
      expect(orden.fechaInicioSugerida <= retiros[1].fecha).toBe(true);
      expect(orden.fechaInicioSugerida).not.toBe('2031-05-08');
    });

    it('el detalle informa qué se puede cambiar según el estado', async () => {
      const id = await crearPedido(NombreEstadoPedido.EnProduccion);
      const { body } = await http()
        .get(`/api/pedidos/${id}`)
        .set(como(tokenEmpleado))
        .expect(200);
      expect(body.acciones).toEqual({
        camposModificables: ['tematica', 'notasProduccion'],
        motivoSinModificar: null,
        motivoSinCancelar:
          'Este pedido ya se encuentra en producción y no puede cancelarse.',
        siguienteEstado: {
          estado: 'ListoParaEntrega',
          accion: 'Marcar como listo',
        },
      });
    });

    it('en producción no deja cambiar la fecha pero sí las notas', async () => {
      const id = await crearPedido(NombreEstadoPedido.EnProduccion);

      const { body } = await modificar(id, {
        estadoVisto: 'EnProduccion',
        ...retiros[0],
      }).expect(422);
      expect(body.errores.fecha).toEqual([
        'La fecha de retiro ya no se puede cambiar: el pedido está en producción.',
      ]);

      await modificar(id, {
        estadoVisto: 'EnProduccion',
        notasProduccion: 'Cuidado con el transporte',
      }).expect(200);
    });

    it('exige la anticipación mínima e indica la próxima fecha disponible', async () => {
      const id = await crearPedido(NombreEstadoPedido.Senado);
      const { body } = await modificar(id, {
        estadoVisto: 'Senado',
        fecha: '2020-01-01',
        hora: '10:00',
      }).expect(422);
      expect(body.errores.fecha[0]).toMatch(
        /no cumple con el tiempo mínimo de anticipación requerido para este tipo de pedido\. La próxima fecha disponible es el \d{2}\/\d{2}\/\d{4}\./,
      );
    });

    it('un pedido listo para retirar ya no se modifica', async () => {
      const id = await crearPedido(NombreEstadoPedido.ListoParaEntrega);
      await modificar(id, {
        estadoVisto: 'ListoParaEntrega',
        tematica: 'Otra',
      }).expect(409);
    });

    it('si el pedido cambió de estado mientras se editaba, no guarda', async () => {
      const id = await crearPedido(NombreEstadoPedido.EnProduccion);
      const { body } = await modificar(id, {
        estadoVisto: 'Senado',
        tematica: 'Otra',
      }).expect(409);
      expect(body.erroresGenerales[0]).toMatch(/cambió de estado/);
    });

    it('sin cambios avisa que no hay nada para guardar', async () => {
      const id = await crearPedido(NombreEstadoPedido.Senado);
      await modificar(id, {
        estadoVisto: 'Senado',
        tematica: 'Dinosaurios',
      }).expect(400);
    });
  });

  describe('Cancelar Pedido Presencial', () => {
    it('cancela un pedido señado dentro del plazo, con el motivo y quién lo hizo, y lo saca de producción', async () => {
      const id = await crearPedido(NombreEstadoPedido.Senado);

      const { body } = await cancelar(id, {
        estadoVisto: 'Senado',
        motivo: 'El cliente llamó para cancelar',
      }).expect(200);

      expect(body.estado).toBe('Cancelado');
      expect(body.control.motivoCancelacion).toBe(
        'El cliente llamó para cancelar',
      );
      expect(
        await dataSource
          .getRepository(OrdenDeProduccion)
          .countBy({ pedido: { id } }),
      ).toBe(0);
      const cambio = await dataSource
        .getRepository(CambioEstadoPedido)
        .findOneOrFail({
          where: { pedido: { id } },
          relations: { usuario: true, estado: true },
        });
      expect(cambio.estado.nombre).toBe('Cancelado');
      expect(cambio.usuario?.id).toBe(usuarioEmpleadoId);
    });

    it('fuera del plazo no se puede cancelar', async () => {
      const id = await crearPedido(
        NombreEstadoPedido.Senado,
        new Date(Date.now() - 25 * HORA),
      );
      const { body } = await cancelar(id, {
        estadoVisto: 'Senado',
        motivo: 'Ya no lo quiere',
      }).expect(409);
      expect(body.erroresGenerales[0]).toMatch(/plazo para cancelar/);
    });

    it('el plazo de una mesa dulce es de 4 días', async () => {
      const id = await crearPedido(
        NombreEstadoPedido.Senado,
        new Date(Date.now() - 3 * 24 * HORA),
        TipoPedido.MesaDulce,
      );
      await cancelar(id, {
        estadoVisto: 'Senado',
        motivo: 'Cambió la fecha del evento',
      }).expect(200);
    });

    it('en producción no se puede cancelar', async () => {
      const id = await crearPedido(NombreEstadoPedido.EnProduccion);
      const { body } = await cancelar(id, {
        estadoVisto: 'EnProduccion',
        motivo: 'x',
      }).expect(409);
      expect(body.erroresGenerales).toEqual([
        'Este pedido ya se encuentra en producción y no puede cancelarse.',
      ]);
    });

    it('exige el motivo', async () => {
      const id = await crearPedido(NombreEstadoPedido.Senado);
      const { body } = await cancelar(id, { estadoVisto: 'Senado' }).expect(
        400,
      );
      expect(body.errores.motivo).toBeDefined();
    });
  });
  describe('Gestionar Estado de Producción del Pedido', () => {
    it('avanza de a un paso, con quién lo hizo, y la orden lo acompaña', async () => {
      const id = await crearPedido(NombreEstadoPedido.Senado);

      const { body: enProduccion } = await avanzar(id, 'Senado').expect(200);
      expect(enProduccion.estado).toBe('EnProduccion');
      expect(enProduccion.acciones.siguienteEstado).toEqual({
        estado: 'ListoParaEntrega',
        accion: 'Marcar como listo',
      });
      expect(
        (
          await dataSource
            .getRepository(OrdenDeProduccion)
            .findOneByOrFail({ pedido: { id } })
        ).estado,
      ).toBe(EstadoOrdenDeProduccion.EnProduccion);

      const { body: listo } = await avanzar(id, 'EnProduccion').expect(200);
      expect(listo.estado).toBe('ListoParaEntrega');
      expect(listo.control.ordenDeProduccion.estado).toBe('Lista');

      const ultimo = await dataSource
        .getRepository(CambioEstadoPedido)
        .findOneOrFail({
          where: { pedido: { id }, estado: { nombre: 'ListoParaEntrega' } },
          relations: { usuario: true },
        });
      expect(ultimo.usuario?.id).toBe(usuarioEmpleadoId);
    });

    it('no entrega un pedido con saldo pendiente; pagado, sí', async () => {
      const id = await crearPedido(NombreEstadoPedido.ListoParaEntrega);
      await pagar(id, 20000, TipoPago.Sena);

      const { body } = await avanzar(id, 'ListoParaEntrega').expect(409);
      expect(body.erroresGenerales[0]).toMatch(
        /saldo pendiente de .*20\.000.*Registrá el cobro del saldo/,
      );

      await pagar(id, 20000, TipoPago.Saldo);
      const { body: entregado } = await avanzar(id, 'ListoParaEntrega').expect(
        200,
      );
      expect(entregado.estado).toBe('Entregado');
      expect(entregado.acciones.siguienteEstado).toBeNull();
    });

    it('un pedido que espera la seña no entra en producción', async () => {
      const id = await crearPedido(
        NombreEstadoPedido.PendienteDeSena,
        null as never,
      );
      const { body } = await avanzar(id, 'PendienteDeSena').expect(409);
      expect(body.erroresGenerales[0]).toMatch(/espera la seña/);
    });

    it('si otro operador ya lo avanzó, no lo avanza dos veces', async () => {
      const id = await crearPedido(NombreEstadoPedido.EnProduccion);
      await avanzar(id, 'Senado').expect(409);
    });
  });

  describe('Resumen del inicio del panel', () => {
    const resumen = async () =>
      (
        await http()
          .get('/api/pedidos/resumen-inicio')
          .set(como(tokenEmpleado))
          .expect(200)
      ).body;

    it('hace falta tener sesión', async () => {
      await http().get('/api/pedidos/resumen-inicio').expect(401);
    });

    it('cuenta los pedidos en curso, los listos, los de esta semana y cómo viene la producción', async () => {
      // La base es compartida: se compara contra lo que había antes.
      const antes = await resumen();
      const estaSemana = instanteLocal(fechaLocalISO(), '15:00');
      const listo = await crearPedido(NombreEstadoPedido.ListoParaEntrega);
      const atrasado = await crearPedido(NombreEstadoPedido.Senado);
      await crearPedido(NombreEstadoPedido.EnProduccion);
      await crearPedido(NombreEstadoPedido.Entregado);
      // Uno que el cliente todavía está pagando en la tienda no cuenta para nada.
      const apartado = await crearPedido(NombreEstadoPedido.PendienteDeSena);
      for (const id of [listo, apartado]) {
        await dataSource
          .getRepository(Pedido)
          .update(id, { fechaEntregaComprometida: estaSemana });
      }
      await dataSource
        .getRepository(OrdenDeProduccion)
        .update(
          { pedido: { id: atrasado } },
          { fechaInicioSugerida: '2020-01-01' },
        );

      const despues = await resumen();

      expect(despues.pedidos.enCurso - antes.pedidos.enCurso).toBe(3);
      expect(
        despues.pedidos.listosParaEntregar - antes.pedidos.listosParaEntregar,
      ).toBe(1);
      expect(
        despues.pedidos.seRetiranEstaSemana - antes.pedidos.seRetiranEstaSemana,
      ).toBe(1);
      expect(despues.produccion.porEmpezar - antes.produccion.porEmpezar).toBe(
        1,
      );
      expect(
        despues.produccion.enProduccion - antes.produccion.enProduccion,
      ).toBe(1);
      expect(despues.produccion.enRiesgo - antes.produccion.enRiesgo).toBe(1);
      expect(
        despues.produccion.semana.pedidos - antes.produccion.semana.pedidos,
      ).toBe(1);
      expect(despues.produccion.semana.capacidadMaxima).toBeGreaterThan(0);
    });
  });

  describe('Consultar Agenda de Producción', () => {
    const agenda = () =>
      http().get('/api/pedidos/agenda-produccion').set(como(tokenEmpleado));

    it('muestra las órdenes en curso, marca las atrasadas y la carga de la semana', async () => {
      const atrasado = await crearPedido(NombreEstadoPedido.Senado);
      await dataSource
        .getRepository(OrdenDeProduccion)
        .update(
          { pedido: { id: atrasado } },
          { fechaInicioSugerida: '2020-01-01' },
        );
      const entregado = await crearPedido(NombreEstadoPedido.Entregado);

      const { body } = await agenda().expect(200);
      const ids = body.ordenes.map((o: { pedidoId: string }) => o.pedidoId);
      expect(ids).toContain(atrasado);
      expect(ids).not.toContain(entregado);
      const orden = body.ordenes.find(
        (o: { pedidoId: string }) => o.pedidoId === atrasado,
      );
      expect(orden).toMatchObject({
        cliente: `Rocío ${APELLIDO}`,
        estado: 'Senado',
        enRiesgo: true,
        diasDeTrabajo: 1,
        ajustable: true,
        siguienteEstado: {
          estado: 'EnProduccion',
          accion: 'Iniciar producción',
        },
      });
      // El retiro de prueba es el sábado 10/05/2031: su semana va del lunes 5 al domingo 11.
      expect(body.semanas).toContainEqual(
        expect.objectContaining({ desde: '2031-05-05', hasta: '2031-05-11' }),
      );
    });

    it('el Administrador ajusta los días de una orden que no empezó y se recalcula el inicio', async () => {
      const id = await crearPedido(NombreEstadoPedido.Senado);
      const orden = await dataSource
        .getRepository(OrdenDeProduccion)
        .findOneByOrFail({ pedido: { id } });

      const { body } = await http()
        .patch(`/api/produccion/ordenes/${orden.id}/ajuste`)
        .set(como(tokenAdmin))
        .send({ ajusteManual: 2 })
        .expect(200);
      expect(body).toMatchObject({ ajusteManual: 2, tiempoEstimadoDias: 3 });
      expect(body.fechaInicioSugerida < '2031-05-09').toBe(true);
    });

    it('un empleado no puede ajustar', async () => {
      const id = await crearPedido(NombreEstadoPedido.Senado);
      const orden = await dataSource
        .getRepository(OrdenDeProduccion)
        .findOneByOrFail({ pedido: { id } });
      await http()
        .patch(`/api/produccion/ordenes/${orden.id}/ajuste`)
        .set(como(tokenEmpleado))
        .send({ ajusteManual: 1 })
        .expect(403);
    });

    it('no deja una orden sin días ni ajusta una que ya empezó', async () => {
      const id = await crearPedido(NombreEstadoPedido.Senado);
      const orden = await dataSource
        .getRepository(OrdenDeProduccion)
        .findOneByOrFail({ pedido: { id } });
      const ajustar = (ajusteManual: number) =>
        http()
          .patch(`/api/produccion/ordenes/${orden.id}/ajuste`)
          .set(como(tokenAdmin))
          .send({ ajusteManual });

      const { body } = await ajustar(-1).expect(422);
      expect(body.errores.ajusteManual).toBeDefined();

      await avanzar(id, 'Senado').expect(200);
      await ajustar(1).expect(409);
    });
  });
});
