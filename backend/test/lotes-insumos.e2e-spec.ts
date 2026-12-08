import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { fechaLocalISO, sumarDias } from '../src/common/utils/fechas';
import { unidadesMedidaSeed } from '../src/database/seeds/unidades-medida.seed';
import { AlmacenamientoService } from '../src/integraciones/almacenamiento/almacenamiento.service';
import {
  CorreoService,
  type MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import { VencimientosService } from '../src/modules/inventario-catalogo/insumos/vencimientos.service';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import {
  NombreRol,
  Rol,
} from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

/** Un apellido que no usa nadie más en la base: los usuarios de esta prueba lo llevan. */
const APELLIDO = 'Lotesprueba';
const CLAVE = 'Clave2026';
const CORREO_EMPLEADO = 'lotes.empleado.e2e@sweetvg.test';
const CORREO_ADMIN = 'lotes.admin.e2e@sweetvg.test';
/** Todo proveedor e insumo de la prueba empieza así, para borrarlos al terminar. */
const PREFIJO = 'E2E Lotes';

describe('Lotes y movimientos de insumos (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenEmpleado: string;
  let tokenAdmin: string;
  let kiloId: string;
  let litroId: string;
  /** Los correos no salen: se guardan acá para revisarlos. */
  const correos: MensajeCorreo[] = [];
  const hoy = fechaLocalISO();
  const enDias = (dias: number) => sumarDias(hoy, dias);

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;
  const deLaPrueba = `SELECT "id" FROM "insumo" WHERE "nombre" LIKE '${PREFIJO}%'`;

  async function limpiarDeposito() {
    await dataSource.query(
      `DELETE FROM "detalle_sdc" WHERE "insumoId" IN (${deLaPrueba})`,
    );
    await dataSource.query(
      `DELETE FROM "solicitud_cotizacion" WHERE "proveedorId" IN (SELECT "id" FROM "proveedor" WHERE "nombre" LIKE '${PREFIJO}%')`,
    );
    // Las rondas que quedaron sin solicitudes eran de esta prueba.
    await dataSource.query(
      `DELETE FROM "ronda_cotizacion" r WHERE NOT EXISTS (SELECT 1 FROM "solicitud_cotizacion" s WHERE s."rondaId" = r."id")`,
    );
    const lotes = `SELECT "id" FROM "lote_insumo" WHERE "insumoId" IN (${deLaPrueba})`;
    await dataSource.query(
      `DELETE FROM "movimiento_insumo" WHERE "loteId" IN (${lotes})`,
    );
    await dataSource.query(
      `DELETE FROM "lote_insumo" WHERE "insumoId" IN (${deLaPrueba})`,
    );
    await dataSource.query(
      `DELETE FROM "historial_precio_insumo" WHERE "insumoId" IN (${deLaPrueba})`,
    );
    await dataSource.query(`DELETE FROM "insumo" WHERE "nombre" LIKE $1`, [
      `${PREFIJO}%`,
    ]);
    await dataSource.query(`DELETE FROM "proveedor" WHERE "nombre" LIKE $1`, [
      `${PREFIJO}%`,
    ]);
  }

  async function limpiarTodo() {
    await limpiarDeposito();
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

  async function crearInsumo(datos: Record<string, unknown> = {}) {
    const { body } = await http()
      .post('/api/insumos')
      .set(como(tokenAdmin))
      .send({
        nombre: `${PREFIJO} Harina`,
        unidadMedidaId: kiloId,
        esPerecedero: true,
        ...datos,
      })
      .expect(201);
    return body.id as string;
  }

  const entrada = (
    insumoId: string,
    datos: Record<string, unknown>,
    token = tokenEmpleado,
  ) =>
    http().post(`/api/insumos/${insumoId}/lotes`).set(como(token)).send(datos);

  const salida = (
    insumoId: string,
    datos: Record<string, unknown>,
    token = tokenEmpleado,
  ) =>
    http()
      .post(`/api/insumos/${insumoId}/movimientos`)
      .set(como(token))
      .send(datos);

  /** Un lote ya vencido no se puede ingresar por la API: se crea directo en la base. */
  async function crearLoteVencido(insumoId: string, cantidad: number) {
    const [fila] = await dataSource.query(
      `INSERT INTO "lote_insumo" ("fechaIngreso", "fechaVencimiento", "cantidadInicial", "cantidadRestante", "precioUnitarioCompra", "estado", "insumoId")
       VALUES (now() - interval '30 days', $1, $2, $2, 100, 'Vigente', $3) RETURNING "id"`,
      [enDias(-2), cantidad, insumoId],
    );
    return fila.id as string;
  }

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
      // MI-02 manda correos y guarda PDF: en la prueba no sale nada a internet.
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
    [{ id: litroId }] = await dataSource.query(
      `SELECT "id" FROM "unidad_medida" WHERE "sigla" = 'l'`,
    );

    await limpiarTodo();
    tokenEmpleado = await crearUsuario('Empleado', 'Ema', CORREO_EMPLEADO);
    tokenAdmin = await crearUsuario('Administrador', 'Ada', CORREO_ADMIN);
  }, 60_000);

  afterAll(async () => {
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "cotizacionAutomaticaActiva" = true`,
    );
    await limpiarTodo();
    await app.close();
  });

  beforeEach(async () => {
    correos.length = 0;
    await limpiarDeposito();
  });

  describe('Registrar Entrada de Lote', () => {
    it('el empleado ingresa un lote: suma stock, fija el precio vigente y queda en el historial', async () => {
      const id = await crearInsumo();
      const { body } = await entrada(id, {
        cantidad: 25,
        precioUnitario: 1200.5,
        fechaVencimiento: enDias(60),
      }).expect(201);

      expect(body).toMatchObject({
        stockActual: 25,
        precioVigente: 1200.5,
        avisos: [],
        restricciones: { registrarMovimiento: null },
      });
      expect(body.lotes).toEqual([
        expect.objectContaining({
          cantidadInicial: 25,
          cantidadRestante: 25,
          situacion: 'Vigente',
          diasParaVencer: 60,
        }),
      ]);
      const [{ count: movimientos }] = await dataSource.query(
        `SELECT count(*) FROM "movimiento_insumo" m JOIN "lote_insumo" l ON l."id" = m."loteId" WHERE l."insumoId" = $1 AND m."tipoMovimiento" = 'Ingreso'`,
        [id],
      );
      expect(Number(movimientos)).toBe(1);
    });

    it('registra un precio nuevo en el historial solo si cambia', async () => {
      const id = await crearInsumo({ esPerecedero: false });
      await entrada(id, { cantidad: 1, precioUnitario: 100 }).expect(201);
      await entrada(id, { cantidad: 1, precioUnitario: 100 }).expect(201);
      await entrada(id, { cantidad: 1, precioUnitario: 130 }).expect(201);

      const historial = await dataSource.query(
        `SELECT "precioUnitario", "fechaHasta" FROM "historial_precio_insumo" WHERE "insumoId" = $1 ORDER BY "fechaDesde"`,
        [id],
      );
      expect(historial).toHaveLength(2);
      expect(Number(historial[0].precioUnitario)).toBe(100);
      expect(historial[0].fechaHasta).not.toBeNull();
      expect(Number(historial[1].precioUnitario)).toBe(130);
      expect(historial[1].fechaHasta).toBeNull();
    });

    it('exige el vencimiento en un perecedero y no acepta un lote vencido', async () => {
      const id = await crearInsumo();
      const { body: sinFecha } = await entrada(id, {
        cantidad: 1,
        precioUnitario: 10,
      }).expect(422);
      expect(sinFecha.errores.fechaVencimiento).toBeDefined();

      const { body: vencido } = await entrada(id, {
        cantidad: 1,
        precioUnitario: 10,
        fechaVencimiento: hoy,
      }).expect(422);
      expect(vencido.errores.fechaVencimiento).toEqual([
        'No se puede ingresar un lote ya vencido.',
      ]);
    });

    it('rechaza cantidad o precio en cero y un proveedor dado de baja', async () => {
      const id = await crearInsumo({ esPerecedero: false });
      const { body } = await entrada(id, {
        cantidad: 0,
        precioUnitario: 0,
      }).expect(400);
      expect(Object.keys(body.errores)).toEqual(
        expect.arrayContaining(['cantidad', 'precioUnitario']),
      );

      const { body: proveedor } = await http()
        .post('/api/proveedores')
        .set(como(tokenAdmin))
        .send({
          nombre: `${PREFIJO} Molino`,
          email: 'lotes.molino.e2e@sweetvg.test',
          telefono: '3751000001',
        })
        .expect(201);
      await http()
        .post(`/api/proveedores/${proveedor.id}/dar-de-baja`)
        .set(como(tokenAdmin))
        .send({ confirmar: true })
        .expect(200);
      const { body: error } = await entrada(id, {
        cantidad: 1,
        precioUnitario: 10,
        proveedorId: proveedor.id,
      }).expect(422);
      expect(error.errores.proveedorId).toBeDefined();
    });

    it('con lotes, la unidad del insumo ya no se puede cambiar', async () => {
      const id = await crearInsumo({ esPerecedero: false });
      await entrada(id, { cantidad: 1, precioUnitario: 10 }).expect(201);
      const { body } = await http()
        .patch(`/api/insumos/${id}`)
        .set(como(tokenAdmin))
        .send({
          nombre: `${PREFIJO} Harina`,
          unidadMedidaId: litroId,
          esPerecedero: false,
        })
        .expect(409);
      expect(body.errores.unidadMedidaId).toBeDefined();
    });
  });

  describe('Registrar Movimiento de Inventario', () => {
    it('descuenta primero del lote que vence antes (FEFO) y agota los que quedan en cero', async () => {
      const id = await crearInsumo();
      await entrada(id, {
        cantidad: 5,
        precioUnitario: 10,
        fechaVencimiento: enDias(90),
      }).expect(201);
      await entrada(id, {
        cantidad: 2,
        precioUnitario: 10,
        fechaVencimiento: enDias(20),
      }).expect(201);

      const { body } = await salida(id, {
        tipoMovimiento: 'EgresoConsumo',
        cantidad: 3.5,
      }).expect(201);

      expect(body.stockActual).toBe(3.5);
      // El que vencía antes se agotó y ya no figura entre los lotes con saldo.
      expect(body.lotes).toEqual([
        expect.objectContaining({ cantidadRestante: 3.5, diasParaVencer: 90 }),
      ]);
      const estados = await dataSource.query(
        `SELECT "estado" FROM "lote_insumo" WHERE "insumoId" = $1 ORDER BY "fechaVencimiento"`,
        [id],
      );
      expect(estados.map((e: { estado: string }) => e.estado)).toEqual([
        'Agotado',
        'Vigente',
      ]);
    });

    it('no deja sacar más que el stock y no usa los lotes vencidos', async () => {
      const id = await crearInsumo();
      await entrada(id, {
        cantidad: 2,
        precioUnitario: 10,
        fechaVencimiento: enDias(30),
      }).expect(201);
      await crearLoteVencido(id, 50);

      const { body } = await salida(id, {
        tipoMovimiento: 'EgresoConsumo',
        cantidad: 3,
      }).expect(422);
      expect(body.errores.cantidad[0]).toContain('hay 2 kg disponibles');
    });

    it('exige el motivo en un ajuste por desperdicio', async () => {
      const id = await crearInsumo({ esPerecedero: false });
      await entrada(id, { cantidad: 2, precioUnitario: 10 }).expect(201);
      const { body } = await salida(id, {
        tipoMovimiento: 'AjusteDesperdicio',
        cantidad: 1,
      }).expect(422);
      expect(body.errores.motivo).toBeDefined();

      await salida(id, {
        tipoMovimiento: 'AjusteDesperdicio',
        cantidad: 1,
        motivo: 'Se cayó la bolsa',
      }).expect(201);
    });

    it('avisa una sola vez cuando el stock cruza el mínimo', async () => {
      const id = await crearInsumo({
        esPerecedero: false,
        stockMinimo: 5,
        stockMaximo: 20,
      });
      await entrada(id, { cantidad: 8, precioUnitario: 10 }).expect(201);

      const { body: primera } = await salida(id, {
        tipoMovimiento: 'EgresoConsumo',
        cantidad: 4,
      }).expect(201);
      expect(primera.avisos).toEqual([
        expect.stringContaining('por debajo de su stock mínimo'),
        `No se pudo pedir cotización de ${PREFIJO} Harina: no tiene proveedores.`,
      ]);

      const { body: segunda } = await salida(id, {
        tipoMovimiento: 'EgresoConsumo',
        cantidad: 1,
      }).expect(201);
      expect(segunda.avisos).toEqual([]);
    });

    it('da de baja el saldo de un lote vencido, pero no uno vigente', async () => {
      const id = await crearInsumo();
      await entrada(id, {
        cantidad: 2,
        precioUnitario: 10,
        fechaVencimiento: enDias(30),
      }).expect(201);
      const vencido = await crearLoteVencido(id, 4);

      const { body: ficha } = await http()
        .get(`/api/insumos/${id}`)
        .set(como(tokenEmpleado))
        .expect(200);
      const vigente = ficha.lotes.find(
        (l: { situacion: string }) => l.situacion !== 'Vencido',
      );
      const { body: error } = await salida(id, {
        tipoMovimiento: 'BajaVencimiento',
        loteId: vigente.id,
        motivo: 'Vencido',
      }).expect(422);
      expect(error.errores.loteId).toBeDefined();

      const { body } = await salida(id, {
        tipoMovimiento: 'BajaVencimiento',
        loteId: vencido,
        motivo: 'Venció en el depósito',
      }).expect(201);
      expect(body.stockActual).toBe(2);
      expect(body.lotes).toHaveLength(1);
    });
  });

  describe('Lotes por vencer, aviso del panel, existencias y vencimiento automático', () => {
    it('lista los lotes vencidos y por vencer con saldo, del más cercano al más lejano', async () => {
      const id = await crearInsumo();
      await entrada(id, {
        cantidad: 1,
        precioUnitario: 10,
        fechaVencimiento: enDias(10),
      }).expect(201);
      await entrada(id, {
        cantidad: 1,
        precioUnitario: 10,
        fechaVencimiento: enDias(200),
      }).expect(201);
      await crearLoteVencido(id, 3);

      const { body } = await http()
        .get('/api/insumos/lotes/por-vencer')
        .query({ insumoId: id })
        .set(como(tokenEmpleado))
        .expect(200);
      expect(
        body.map((l: { situacion: string; diasParaVencer: number }) => [
          l.situacion,
          l.diasParaVencer,
        ]),
      ).toEqual([
        ['Vencido', -2],
        ['PorVencer', 10],
      ]);

      const { body: soloVencidos } = await http()
        .get('/api/insumos/lotes/por-vencer')
        .query({ insumoId: id, estado: 'Vencido' })
        .set(como(tokenEmpleado))
        .expect(200);
      expect(soloVencidos).toHaveLength(1);

      const { body: resumen } = await http()
        .get('/api/insumos/lotes/resumen-vencimientos')
        .set(como(tokenEmpleado))
        .expect(200);
      expect(resumen.porVencer).toBeGreaterThanOrEqual(1);
      expect(resumen.vencidos).toBeGreaterThanOrEqual(1);
    });

    it('muestra las existencias con su semáforo y las alertas de vencimiento', async () => {
      const rojo = await crearInsumo({
        nombre: `${PREFIJO} B rojo`,
        esPerecedero: false,
        stockMinimo: 5,
        stockMaximo: 10,
      });
      await entrada(rojo, { cantidad: 1, precioUnitario: 10 }).expect(201);
      const verde = await crearInsumo({
        nombre: `${PREFIJO} A verde`,
        stockMinimo: 1,
        stockMaximo: 10,
      });
      await entrada(verde, {
        cantidad: 5,
        precioUnitario: 10,
        fechaVencimiento: enDias(3),
      }).expect(201);

      const { body } = await http()
        .get('/api/insumos/existencias')
        .query({ busqueda: PREFIJO })
        .set(como(tokenEmpleado))
        .expect(200);
      expect(
        body.map((e: { nombre: string; semaforo: string }) => [
          e.nombre,
          e.semaforo,
        ]),
      ).toEqual([
        [`${PREFIJO} B rojo`, 'Rojo'],
        [`${PREFIJO} A verde`, 'Verde'],
      ]);
      expect(body[1].tieneLotesPorVencer).toBe(true);

      await http()
        .get('/api/stock-vidriera/existencias')
        .set(como(tokenEmpleado))
        .expect(200);

      // Filtro de bajo stock en Insumos y aviso del inicio del panel.
      const { body: bajos } = await http()
        .get('/api/insumos')
        .query({ busqueda: PREFIJO, bajoStock: 'true' })
        .set(como(tokenEmpleado))
        .expect(200);
      expect(bajos.items.map((i: { nombre: string }) => i.nombre)).toEqual([
        `${PREFIJO} B rojo`,
      ]);
      const { body: resumen } = await http()
        .get('/api/insumos/resumen-stock-bajo')
        .set(como(tokenEmpleado))
        .expect(200);
      expect(resumen.nombres).toContain(`${PREFIJO} B rojo`);
    });

    it('el proceso automático marca como vencidos los lotes cuya fecha pasó', async () => {
      const id = await crearInsumo();
      const lote = await crearLoteVencido(id, 1);
      const marcados = await app.get(VencimientosService).marcarLotesVencidos();
      expect(marcados).toBeGreaterThanOrEqual(1);
      const [{ estado }] = await dataSource.query(
        `SELECT "estado" FROM "lote_insumo" WHERE "id" = $1`,
        [lote],
      );
      expect(estado).toBe('Vencido');
    });
  });

  describe('solicitudes de cotización automáticas (MI-02)', () => {
    const CORREO_PROVEEDOR = 'lotes.cotiza.e2e@sweetvg.test';

    async function insumoConProveedor(datos: Record<string, unknown> = {}) {
      const { body: proveedor } = await http()
        .post('/api/proveedores')
        .set(como(tokenAdmin))
        .send({
          nombre: `${PREFIJO} Distribuidora`,
          contacto: 'Ana',
          email: CORREO_PROVEEDOR,
          telefono: '3751000002',
        })
        .expect(201);
      return crearInsumo({
        esPerecedero: false,
        stockMinimo: 20,
        stockMaximo: 100,
        proveedorIds: [proveedor.id],
        ...datos,
      });
    }

    const solicitudes = () =>
      dataSource.query(
        `SELECT s."numeroSdc", s."estado", s."emailDestino", s."rutaPdf", d."cantidadSolicitada"
         FROM "solicitud_cotizacion" s JOIN "detalle_sdc" d ON d."solicitudId" = s."id"
         WHERE d."insumoId" IN (${deLaPrueba})`,
      );

    it('al cruzar el mínimo pide al proveedor lo que falta hasta el máximo, con el PDF adjunto (CP-07 caso 1)', async () => {
      const id = await insumoConProveedor();
      await entrada(id, { cantidad: 25, precioUnitario: 10 }).expect(201);

      const { body } = await salida(id, {
        tipoMovimiento: 'EgresoConsumo',
        cantidad: 10,
      }).expect(201);

      const [solicitud] = await solicitudes();
      expect(solicitud).toMatchObject({
        estado: 'Enviada',
        emailDestino: CORREO_PROVEEDOR,
        cantidadSolicitada: '85.000',
      });
      expect(body.avisos[1]).toBe(
        `Se pidió cotización a ${PREFIJO} Distribuidora (solicitud N° ${solicitud.numeroSdc}): ${PREFIJO} Harina 85 kg.`,
      );
      const alProveedor = correos.find((c) => c.para === CORREO_PROVEEDOR)!;
      expect(
        alProveedor.adjuntos?.[0].contenido.subarray(0, 5).toString(),
      ).toBe('%PDF-');
      // Mientras siga por debajo, otra salida no vuelve a pedir.
      await salida(id, { tipoMovimiento: 'EgresoConsumo', cantidad: 1 }).expect(
        201,
      );
      expect(await solicitudes()).toHaveLength(1);
    });

    it('desactivada, avisa el stock bajo pero no pide cotización (CP-07 caso 5)', async () => {
      await http()
        .patch('/api/configuracion/cotizacion-automatica')
        .set(como(tokenAdmin))
        .send({ activa: false })
        .expect(200);
      try {
        const id = await insumoConProveedor();
        await entrada(id, { cantidad: 25, precioUnitario: 10 }).expect(201);
        const { body } = await salida(id, {
          tipoMovimiento: 'EgresoConsumo',
          cantidad: 10,
        }).expect(201);
        expect(body.avisos[1]).toContain('está desactivada');
        expect(await solicitudes()).toEqual([]);
        expect(correos).toEqual([]);
      } finally {
        await http()
          .patch('/api/configuracion/cotizacion-automatica')
          .set(como(tokenAdmin))
          .send({ activa: true })
          .expect(200);
      }
    });

    it('el empleado no puede apagar la cotización automática', async () => {
      await http()
        .patch('/api/configuracion/cotizacion-automatica')
        .set(como(tokenEmpleado))
        .send({ activa: false })
        .expect(403);
    });

    it('subir el mínimo por encima del stock también pide cotización', async () => {
      const id = await insumoConProveedor();
      await entrada(id, { cantidad: 25, precioUnitario: 10 }).expect(201);

      const { body } = await http()
        .patch(`/api/insumos/${id}/umbrales`)
        .set(como(tokenAdmin))
        .send({ stockMinimo: 30, stockMaximo: 100 })
        .expect(200);

      expect(body.avisos[0]).toContain('por debajo de su nuevo stock mínimo');
      expect(await solicitudes()).toMatchObject([
        { cantidadSolicitada: '75.000' },
      ]);
    });

    it('si un lote vence y deja el stock bajo el mínimo, pide cotización (CP-07 caso 6)', async () => {
      const id = await insumoConProveedor();
      await entrada(id, { cantidad: 13, precioUnitario: 10 }).expect(201);
      await crearLoteVencido(id, 12);

      await app.get(VencimientosService).marcarLotesVencidos();

      expect(await solicitudes()).toMatchObject([
        { cantidadSolicitada: '87.000' },
      ]);
    });
  });
});
