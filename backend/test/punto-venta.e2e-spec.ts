import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { fechaLocalISO } from '../src/common/utils/fechas';
import { catalogoSeed } from '../src/database/seeds/catalogo.seed';
import { configuracionSeed } from '../src/database/seeds/configuracion.seed';
import { mediosPagoSeed } from '../src/database/seeds/medios-pago.seed';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import {
  NombreRol,
  Rol,
} from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

/** Un apellido que no usa nadie más en la base: todo lo de esta prueba lo lleva. */
const APELLIDO = 'Mostradorprueba';
const CLAVE = 'Clave2026';
const CORREO_EMPLEADO = 'mostrador.empleado.e2e@sweetvg.test';
const CORREO_ADMIN = 'mostrador.admin.e2e@sweetvg.test';
const PRODUCTO = 'Torta Rogel';
const STOCK_INICIAL = 10;

interface Presentacion {
  id: string;
  nombre: string;
  precio: number;
  unidadesBase: number;
}

describe('Punto de venta (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenEmpleado: string;
  let tokenAdmin: string;
  let productoId: string;
  let porcion: Presentacion;
  let entera: Presentacion;
  let clienteId: string;
  let anterior: {
    stock: number | null;
    tope: number;
  };
  /** El cierre que creó la prueba, para deshacerlo al terminar. */
  let cierreCreado: string | null = null;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarVentas() {
    // Las del mostrador (las registra el empleado de prueba) y las compras online del cliente de prueba.
    const ventas = `SELECT "id" FROM "venta" WHERE "empleadoId" IN (${personas}) OR "clienteId" IN (${personas})`;
    await dataSource.query(`DELETE FROM "pago" WHERE "ventaId" IN (${ventas})`);
    await dataSource.query(
      `DELETE FROM "detalle_venta" WHERE "ventaId" IN (${ventas})`,
    );
    await dataSource.query(
      `DELETE FROM "venta" WHERE "empleadoId" IN (${personas}) OR "clienteId" IN (${personas})`,
    );
  }

  async function limpiarTodo() {
    await limpiarVentas();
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

  async function crearUsuario(
    rolNombre: NombreRol,
    nombre: string,
    email: string,
  ) {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: rolNombre });
    const persona = await dataSource
      .getRepository(Persona)
      .save({ nombre, apellido: APELLIDO, telefono: null, email });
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

  async function fijarStock(cantidad: number) {
    await dataSource.query(
      `INSERT INTO "stock_vidriera" ("productoId", "cantidadDisponible", "fechaUltimaActualizacion")
       VALUES ($1, $2, now())
       ON CONFLICT ("productoId") DO UPDATE SET "cantidadDisponible" = $2`,
      [productoId, cantidad],
    );
  }

  async function stockActual(): Promise<number> {
    const [fila] = await dataSource.query(
      `SELECT "cantidadDisponible" FROM "stock_vidriera" WHERE "productoId" = $1`,
      [productoId],
    );
    return fila.cantidadDisponible as number;
  }

  async function ultimaCompra(): Promise<string | null> {
    const cliente = await dataSource
      .getRepository(Cliente)
      .findOneByOrFail({ id: clienteId });
    return cliente.fechaUltimaCompra;
  }

  const calcular = (token: string, datos: Record<string, unknown>) =>
    http()
      .post('/api/punto-venta/ventas/calcular')
      .set(como(token))
      .send(datos);

  const registrar = (token: string, datos: Record<string, unknown>) =>
    http().post('/api/punto-venta/ventas').set(como(token)).send(datos);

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
    await catalogoSeed.ejecutar(dataSource);
    await mediosPagoSeed.ejecutar(dataSource);
    await limpiarTodo();

    tokenEmpleado = await crearUsuario('Empleado', 'Ema', CORREO_EMPLEADO);
    tokenAdmin = await crearUsuario('Administrador', 'Ada', CORREO_ADMIN);

    const cliente = await dataSource.getRepository(Persona).save({
      nombre: 'Carla',
      apellido: APELLIDO,
      telefono: null,
      email: null,
    });
    await dataSource.getRepository(Cliente).save({
      id: cliente.id,
      estado: 'Activo',
      fechaRegistro: '2026-01-01',
      canalAlta: 'Presencial',
      fechaUltimaCompra: '2026-01-15',
    });
    clienteId = cliente.id;

    const [{ id }] = await dataSource.query(
      `SELECT "id" FROM "producto" WHERE "nombre" = $1`,
      [PRODUCTO],
    );
    productoId = id;
    const [stock] = await dataSource.query(
      `SELECT "cantidadDisponible" FROM "stock_vidriera" WHERE "productoId" = $1`,
      [productoId],
    );
    const [config] = await dataSource.query(
      `SELECT "porcentajeDescuentoMaximoEmpleado" FROM "configuracion_sistema"`,
    );
    anterior = {
      stock: stock ? (stock.cantidadDisponible as number) : null,
      tope: Number(config.porcentajeDescuentoMaximoEmpleado),
    };
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "porcentajeDescuentoMaximoEmpleado" = 0`,
    );
    await fijarStock(STOCK_INICIAL);
  });

  afterAll(async () => {
    if (cierreCreado) {
      await dataSource.query(
        `UPDATE "pago" SET "cierreCajaId" = NULL WHERE "cierreCajaId" = $1`,
        [cierreCreado],
      );
      await dataSource.query(`DELETE FROM "cierre_caja" WHERE "id" = $1`, [
        cierreCreado,
      ]);
    }
    await limpiarTodo();
    if (anterior.stock === null) {
      await dataSource.query(
        `DELETE FROM "stock_vidriera" WHERE "productoId" = $1`,
        [productoId],
      );
    } else {
      await fijarStock(anterior.stock);
    }
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "porcentajeDescuentoMaximoEmpleado" = $1`,
      [anterior.tope],
    );
    await app.close();
  });

  it('muestra los productos de vidriera con su stock y cuántas presentaciones alcanzan', async () => {
    const { body } = await http()
      .get('/api/punto-venta/productos')
      .set(como(tokenEmpleado))
      .expect(200);
    const producto = body.productos.find(
      (p: { id: string }) => p.id === productoId,
    );
    expect(producto.unidadesDisponibles).toBe(STOCK_INICIAL);
    porcion = producto.presentaciones.find(
      (p: Presentacion) => p.unidadesBase === 1,
    );
    entera = producto.presentaciones.find(
      (p: Presentacion) => p.unidadesBase === 8,
    );
    expect(porcion).toMatchObject({ maximo: STOCK_INICIAL });
    expect(entera).toMatchObject({ maximo: 1 });
  });

  it('calcula la venta con el descuento del Administrador y el vuelto', async () => {
    const { body } = await calcular(tokenAdmin, {
      items: [{ modalidadId: porcion.id, cantidad: 2 }],
      porcentajeDescuento: 10,
      motivoDescuento: 'Cliente frecuente',
      montoRecibido: 100000,
    }).expect(200);
    const subtotal = porcion.precio * 2;
    const descuento = Math.round(subtotal * 10) / 100;
    expect(body).toMatchObject({
      subtotal,
      porcentajeDescuento: 10,
      montoDescuento: descuento,
      total: subtotal - descuento,
      vuelto: 100000 - (subtotal - descuento),
      montoFaltante: null,
    });
  });

  it('el Empleado no puede descontar si el Administrador no le habilitó un tope', async () => {
    const { body } = await calcular(tokenEmpleado, {
      items: [{ modalidadId: porcion.id, cantidad: 1 }],
      porcentajeDescuento: 5,
      motivoDescuento: 'Cliente frecuente',
    }).expect(422);
    expect(body.errores.porcentajeDescuento[0]).toContain(
      'No tenés habilitado',
    );
  });

  it('el Empleado puede descontar hasta el tope configurado', async () => {
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "porcentajeDescuentoMaximoEmpleado" = 10`,
    );
    const { body } = await calcular(tokenEmpleado, {
      items: [{ modalidadId: porcion.id, cantidad: 1 }],
      porcentajeDescuento: 15,
      motivoDescuento: 'Cliente frecuente',
    }).expect(422);
    expect(body.errores.porcentajeDescuento).toEqual([
      'Podés aplicar un descuento de hasta 10%.',
    ]);
    await calcular(tokenEmpleado, {
      items: [{ modalidadId: porcion.id, cantidad: 1 }],
      porcentajeDescuento: 10,
      motivoDescuento: 'Cliente frecuente',
    }).expect(200);
  });

  it('pide el motivo cuando hay descuento', async () => {
    const { body } = await calcular(tokenAdmin, {
      items: [{ modalidadId: porcion.id, cantidad: 1 }],
      porcentajeDescuento: 10,
    }).expect(400);
    expect(body.errores.motivoDescuento).toBeDefined();
  });

  it('marca la línea que no tiene stock suficiente (una entera y tres porciones superan 10)', async () => {
    const { body } = await calcular(tokenEmpleado, {
      items: [
        { modalidadId: entera.id, cantidad: 1 },
        { modalidadId: porcion.id, cantidad: 3 },
      ],
    }).expect(422);
    expect(body.errores['items.0.cantidad'][0]).toContain('No alcanza');
    expect(body.errores['items.1.cantidad'][0]).toContain('No alcanza');
  });

  it('no registra la venta si el efectivo recibido no alcanza', async () => {
    const { body } = await registrar(tokenEmpleado, {
      items: [{ modalidadId: porcion.id, cantidad: 1 }],
      totalInformado: porcion.precio,
      cobro: { medioPago: 'Efectivo', montoRecibido: porcion.precio - 1 },
    }).expect(422);
    expect(body.errores['cobro.montoRecibido']).toBeDefined();
    expect(await stockActual()).toBe(STOCK_INICIAL);
  });

  it('no registra la venta si el total cambió desde que se informó', async () => {
    const { body } = await registrar(tokenEmpleado, {
      items: [{ modalidadId: porcion.id, cantidad: 1 }],
      totalInformado: porcion.precio + 100,
      cobro: { medioPago: 'Transferencia' },
    }).expect(409);
    expect(body.erroresGenerales[0]).toContain('El total de la venta cambió');
  });

  let ventaId: string;
  let numeroVenta: number;

  it('registra la venta con cliente, descuenta el stock y anota la última compra', async () => {
    const subtotal = porcion.precio * 3;
    const total = subtotal - Math.round(subtotal * 10) / 100;
    const { body } = await registrar(tokenAdmin, {
      items: [{ modalidadId: porcion.id, cantidad: 3 }],
      clienteId,
      porcentajeDescuento: 10,
      motivoDescuento: 'Cliente frecuente',
      totalInformado: total,
      cobro: { medioPago: 'Efectivo', montoRecibido: total + 500 },
    }).expect(201);
    ventaId = body.id;
    numeroVenta = body.numeroVenta;
    expect(body).toMatchObject({
      estado: 'Activa',
      cliente: { id: clienteId, nombre: `Carla ${APELLIDO}` },
      atendidoPor: `Ada ${APELLIDO}`,
      autorizoDescuento: `Ada ${APELLIDO}`,
      motivoDescuento: 'Cliente frecuente',
      total,
      pago: { medio: 'Efectivo', vuelto: 500 },
      anulable: true,
    });
    expect(await stockActual()).toBe(STOCK_INICIAL - 3);
    expect(await ultimaCompra()).toBe(fechaLocalISO());
  });

  it('registra una venta a consumidor final por transferencia', async () => {
    const { body } = await registrar(tokenEmpleado, {
      items: [{ modalidadId: porcion.id, cantidad: 1 }],
      totalInformado: porcion.precio,
      cobro: { medioPago: 'Transferencia', comprobante: 'OP-123' },
    }).expect(201);
    expect(body).toMatchObject({
      cliente: null,
      pago: { medio: 'Transferencia', comprobante: 'OP-123', vuelto: 0 },
    });
    expect(await stockActual()).toBe(STOCK_INICIAL - 4);
  });

  it('busca la venta por número y por cliente', async () => {
    const porNumero = await http()
      .get('/api/punto-venta/ventas')
      .query({ numero: numeroVenta })
      .set(como(tokenEmpleado))
      .expect(200);
    expect(porNumero.body.items).toHaveLength(1);
    expect(porNumero.body.items[0]).toMatchObject({
      id: ventaId,
      cliente: `Carla ${APELLIDO}`,
      medioPago: 'Efectivo',
    });
    const porCliente = await http()
      .get('/api/punto-venta/ventas')
      .query({ cliente: 'carla mostradorprueba' })
      .set(como(tokenEmpleado))
      .expect(200);
    expect(porCliente.body.total).toBe(1);
  });

  it('anula la venta: repone el stock y recalcula la última compra del cliente', async () => {
    const { body } = await http()
      .post(`/api/punto-venta/ventas/${ventaId}/anular`)
      .set(como(tokenEmpleado))
      .expect(200);
    expect(body).toMatchObject({ estado: 'Anulada', anulable: false });
    expect(await stockActual()).toBe(STOCK_INICIAL - 1);
    // No le queda ninguna otra compra válida.
    expect(await ultimaCompra()).toBeNull();

    await http()
      .post(`/api/punto-venta/ventas/${ventaId}/anular`)
      .set(como(tokenEmpleado))
      .expect(409);
  });

  it('el Empleado no ve el cierre de caja', async () => {
    await http()
      .get('/api/cierre-caja/hoy')
      .set(como(tokenEmpleado))
      .expect(403);
  });

  it('el cierre de caja consolida lo cobrado sin las ventas anuladas y bloquea anular después', async () => {
    const { body: hoy } = await http()
      .get('/api/cierre-caja/hoy')
      .set(como(tokenAdmin))
      .expect(200);
    if (hoy.cerrado) {
      // La base de desarrollo ya tiene el cierre de hoy: no se puede probar el resto sin pisarlo.
      console.warn('Ya existe un cierre de caja de hoy: se omite esta prueba.');
      return;
    }
    expect(hoy.resumen.totalTransferencia).toBeGreaterThanOrEqual(
      porcion.precio,
    );

    // Una venta nueva que va a quedar dentro del cierre.
    const { body: venta } = await registrar(tokenEmpleado, {
      items: [{ modalidadId: porcion.id, cantidad: 1 }],
      totalInformado: porcion.precio,
      cobro: { medioPago: 'QR' },
    }).expect(201);

    const { body: cierre } = await http()
      .post('/api/cierre-caja')
      .set(como(tokenAdmin))
      .expect(201);
    cierreCreado = cierre.id;
    expect(cierre.fecha).toBe(fechaLocalISO());
    expect(cierre.realizadoPor).toBe(`Ada ${APELLIDO}`);
    expect(cierre.totalGeneral).toBe(
      cierre.totalEfectivo + cierre.totalTransferencia + cierre.totalQR,
    );
    expect(cierre.totalQR).toBeGreaterThanOrEqual(porcion.precio);

    // La venta anulada no entró en el cierre.
    const [{ cierreCajaId }] = await dataSource.query(
      `SELECT "cierreCajaId" FROM "pago" WHERE "ventaId" = $1`,
      [ventaId],
    );
    expect(cierreCajaId).toBeNull();

    await http().post('/api/cierre-caja').set(como(tokenAdmin)).expect(409);

    const { body: segundo } = await http()
      .get('/api/cierre-caja/hoy')
      .set(como(tokenAdmin))
      .expect(200);
    expect(segundo).toMatchObject({ cerrado: true, cierre: { id: cierre.id } });

    const { body: error } = await http()
      .post(`/api/punto-venta/ventas/${venta.id}/anular`)
      .set(como(tokenEmpleado))
      .expect(409);
    expect(error.erroresGenerales[0]).toContain('cierre de caja');

    const pdf = await http()
      .get(`/api/cierre-caja/${cierre.id}/pdf`)
      .set(como(tokenAdmin))
      .expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
  });

  it('muestra las compras online ya pagadas y deja marcarlas como retiradas, pero no anularlas', async () => {
    const compraOnline = async (estado: string) =>
      (
        await dataSource.query(
          `INSERT INTO "venta" ("fechaHora", "montoTotal", "canalOrigen", "estado", "fechaHoraRetiro", "clienteId")
           VALUES (now(), 6000, 'Online', $1, '2030-03-04T15:00:00Z', $2) RETURNING "id"`,
          [estado, clienteId],
        )
      )[0].id as string;
    const pagada = await compraOnline('PagadoPendienteDeRetiro');
    // La que nunca se pagó no se muestra en el panel.
    await compraOnline('PendienteDePago');
    const buscar = (canal: string) =>
      http()
        .get('/api/punto-venta/ventas')
        .query({ canal, cliente: 'carla mostradorprueba' })
        .set(como(tokenEmpleado))
        .expect(200);

    const online = await buscar('Online');
    expect(online.body.items).toEqual([
      expect.objectContaining({
        id: pagada,
        canalOrigen: 'Online',
        estado: 'PagadoPendienteDeRetiro',
      }),
    ]);
    const mostrador = await buscar('Presencial');
    expect(
      mostrador.body.items.every(
        (v: { canalOrigen: string }) => v.canalOrigen === 'Presencial',
      ),
    ).toBe(true);

    const detalle = await http()
      .get(`/api/punto-venta/ventas/${pagada}`)
      .set(como(tokenEmpleado))
      .expect(200);
    expect(detalle.body).toMatchObject({
      canalOrigen: 'Online',
      fechaHoraRetiro: '2030-03-04T15:00:00.000Z',
      retirable: true,
      fechaHoraRetiroEfectivo: null,
      anulable: false,
    });
    expect(detalle.body.motivoNoAnulable).toMatch(/tienda online/);

    const retiro = await http()
      .post(`/api/punto-venta/ventas/${pagada}/retirar`)
      .set(como(tokenEmpleado))
      .expect(200);
    expect(retiro.body).toMatchObject({ estado: 'Retirada', retirable: false });
    expect(retiro.body.fechaHoraRetiroEfectivo).not.toBeNull();
    const otraVez = await http()
      .post(`/api/punto-venta/ventas/${pagada}/retirar`)
      .set(como(tokenAdmin))
      .expect(409);
    expect(otraVez.body.erroresGenerales).toEqual([
      'Esta compra ya figura como retirada.',
    ]);
  });
});
