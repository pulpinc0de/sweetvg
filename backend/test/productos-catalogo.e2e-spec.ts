import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { unidadesMedidaSeed } from '../src/database/seeds/unidades-medida.seed';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import {
  NombreRol,
  Rol,
} from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const APELLIDO = 'Catalogoprueba';
const CLAVE = 'Clave2026';
const CORREO_EMPLEADO = 'catalogo.empleado.e2e@sweetvg.test';
const CORREO_ADMIN = 'catalogo.admin.e2e@sweetvg.test';
/** Todo insumo, producto y categoría de la prueba empieza así, para borrarlos al terminar. */
const PREFIJO = 'E2E Catálogo';

describe('Productos del catálogo con receta y costos (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenEmpleado: string;
  let tokenAdmin: string;
  let categoriaId: string;
  const unidad: Record<string, string> = {};
  let valorHoraAnterior: number;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarCatalogo() {
    const productos = `SELECT "id" FROM "producto" WHERE "nombre" LIKE '${PREFIJO}%'`;
    const modalidades = `SELECT "id" FROM "modalidad_producto" WHERE "productoId" IN (${productos})`;
    await dataSource.query(
      `DELETE FROM "historial_precio_producto" WHERE "modalidadId" IN (${modalidades})`,
    );
    await dataSource.query(
      `DELETE FROM "modalidad_producto" WHERE "productoId" IN (${productos})`,
    );
    await dataSource.query(
      `DELETE FROM "componente_producto" WHERE "productoId" IN (${productos}) OR "componenteId" IN (${productos})`,
    );
    await dataSource.query(
      `DELETE FROM "receta" WHERE "productoId" IN (${productos})`,
    );
    await dataSource.query(
      `DELETE FROM "producto" WHERE "nombre" LIKE '${PREFIJO}%'`,
    );
    const insumos = `SELECT "id" FROM "insumo" WHERE "nombre" LIKE '${PREFIJO}%'`;
    const lotes = `SELECT "id" FROM "lote_insumo" WHERE "insumoId" IN (${insumos})`;
    await dataSource.query(
      `DELETE FROM "movimiento_insumo" WHERE "loteId" IN (${lotes})`,
    );
    await dataSource.query(
      `DELETE FROM "lote_insumo" WHERE "insumoId" IN (${insumos})`,
    );
    await dataSource.query(
      `DELETE FROM "historial_precio_insumo" WHERE "insumoId" IN (${insumos})`,
    );
    await dataSource.query(
      `DELETE FROM "insumo" WHERE "nombre" LIKE '${PREFIJO}%'`,
    );
  }

  async function limpiarTodo() {
    await limpiarCatalogo();
    await dataSource.query(
      `DELETE FROM "categoria_producto" WHERE "nombre" LIKE '${PREFIJO}%'`,
    );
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

  /** Un insumo con un lote al precio dado (por unidad del insumo). */
  async function insumoConPrecio(
    nombre: string,
    sigla: string,
    precio: number | null,
  ) {
    const { body } = await http()
      .post('/api/insumos')
      .set(como(tokenAdmin))
      .send({
        nombre: `${PREFIJO} ${nombre}`,
        unidadMedidaId: unidad[sigla],
        esPerecedero: false,
      })
      .expect(201);
    if (precio !== null) await entrada(body.id as string, precio);
    return body.id as string;
  }

  const entrada = (insumoId: string, precio: number) =>
    http()
      .post(`/api/insumos/${insumoId}/lotes`)
      .set(como(tokenAdmin))
      .send({ cantidad: 100, precioUnitario: precio })
      .expect(201);

  const historial = (productoId: string) =>
    dataSource.query(
      `SELECT m."nombre", h."costoTotal", h."precioVenta", h."motivo", h."fechaHasta"
       FROM "historial_precio_producto" h JOIN "modalidad_producto" m ON m."id" = h."modalidadId"
       WHERE m."productoId" = $1 ORDER BY h."fechaDesde", m."nombre"`,
      [productoId],
    );

  /** Torta de 8 porciones: 1 kg de harina (500 g) y 2 h de trabajo. */
  function torta(harina: string, cambios: Record<string, unknown> = {}) {
    return {
      nombre: `${PREFIJO} Torta`,
      categoriaId,
      tipoProducto: 'Elaborado',
      vendeEnVidriera: true,
      vendeEnMesaDulce: false,
      unidadBase: 'porción',
      porcentajeGastosIndirectos: 10,
      porcentajeMargen: 50,
      presentaciones: [
        { nombre: 'Porción', unidadesBase: 1, precioVenta: 3000 },
        { nombre: 'Entera', unidadesBase: 8, precioVenta: 20000 },
      ],
      escalas: [
        {
          unidadesRinde: 8,
          tiempoElaboracionHoras: 2,
          esReferencia: true,
          insumos: [
            { insumoId: harina, cantidad: 1000, unidadMedidaId: unidad.g },
          ],
        },
      ],
      ...cambios,
    };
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
      .compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    dataSource = app.get(DataSource);
    await unidadesMedidaSeed.ejecutar(dataSource);
    for (const fila of await dataSource.query(
      `SELECT "id", "sigla" FROM "unidad_medida"`,
    )) {
      unidad[fila.sigla as string] = fila.id as string;
    }
    await limpiarTodo();
    [{ id: categoriaId }] = await dataSource.query(
      `INSERT INTO "categoria_producto" ("nombre") VALUES ($1) RETURNING "id"`,
      [`${PREFIJO} Tortas`],
    );
    // El costo de la mano de obra se fija para que las cuentas den números redondos.
    [{ costoManoObraHora: valorHoraAnterior }] = await dataSource.query(
      `SELECT "costoManoObraHora" FROM "configuracion_sistema" LIMIT 1`,
    );
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "costoManoObraHora" = 2000`,
    );
    tokenEmpleado = await crearUsuario('Empleado', 'Ema', CORREO_EMPLEADO);
    tokenAdmin = await crearUsuario('Administrador', 'Ada', CORREO_ADMIN);
  }, 60_000);

  afterAll(async () => {
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "costoManoObraHora" = $1`,
      [valorHoraAnterior],
    );
    await limpiarTodo();
    await app.close();
  });

  beforeEach(() => limpiarCatalogo());

  it('calcula los costos en vivo: ingredientes, mano de obra, indirectos y precio base', async () => {
    const harina = await insumoConPrecio('Harina', 'kg', 1000);
    const { body } = await http()
      .post('/api/productos/calcular')
      .set(como(tokenAdmin))
      .send(torta(harina))
      .expect(200);
    // 1 kg × $1.000 + 2 h × $2.000 = $5.000 directo; 10 % indirectos = $500; total $5.500.
    expect(body.costo).toMatchObject({
      ingredientes: 1000,
      manoDeObra: 4000,
      indirectos: 500,
      total: 5500,
      porUnidadBase: 687.5,
    });
    expect(body.presentaciones).toEqual([
      expect.objectContaining({
        nombre: 'Porción',
        costo: 687.5,
        precioBase: 1031.25,
      }),
      expect.objectContaining({
        nombre: 'Entera',
        costo: 5500,
        precioBase: 8250,
      }),
    ]);
    expect(body.faltantes).toEqual([]);
  });

  it('registra el producto con su receta y deja el costo y el precio en el historial', async () => {
    const harina = await insumoConPrecio('Harina', 'kg', 1000);
    const { body } = await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send(torta(harina))
      .expect(201);
    expect(body).toMatchObject({
      nombre: `${PREFIJO} Torta`,
      activo: true,
      advertencias: [],
      escalas: [
        expect.objectContaining({
          unidadesRinde: 8,
          esReferencia: true,
          insumos: [
            expect.objectContaining({
              cantidad: 1000,
              unidad: expect.objectContaining({ sigla: 'g' }),
            }),
          ],
        }),
      ],
    });
    // La ficha del insumo muestra en qué recetas se usa y cuánto.
    const { body: insumo } = await http()
      .get(`/api/insumos/${harina}`)
      .set(como(tokenEmpleado))
      .expect(200);
    expect(insumo.recetas).toEqual([
      {
        producto: expect.objectContaining({ nombre: `${PREFIJO} Torta` }),
        escalas: [
          { unidadesRinde: 8, esReferencia: true, cantidad: 1000, unidad: 'g' },
        ],
      },
    ]);
    const filas = await historial(body.id as string);
    expect(
      filas.map((f: { nombre: string; motivo: string }) => [
        f.nombre,
        f.motivo,
      ]),
    ).toEqual([
      ['Entera', 'Alta'],
      ['Porción', 'Alta'],
    ]);

    // El empleado busca el producto, pero la ficha técnica con costos es del Administrador.
    const { body: encontrados } = await http()
      .get('/api/productos')
      .query({ busqueda: `${PREFIJO} Torta` })
      .set(como(tokenEmpleado))
      .expect(200);
    expect(encontrados.items).toHaveLength(1);
    await http()
      .get(`/api/productos/${body.id}`)
      .set(como(tokenEmpleado))
      .expect(403);
  });

  it('avisa si un precio queda por debajo del costo, pero deja guardar', async () => {
    const harina = await insumoConPrecio('Harina', 'kg', 1000);
    const { body } = await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send(
        torta(harina, {
          presentaciones: [
            { nombre: 'Entera', unidadesBase: 8, precioVenta: 5000 },
          ],
        }),
      )
      .expect(201);
    expect(body.advertencias).toHaveLength(1);
  });

  it('no guarda si un insumo no tiene precio, ni repite nombres', async () => {
    const sinPrecio = await insumoConPrecio('Crema', 'l', null);
    const { body } = await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send(
        torta(sinPrecio, {
          escalas: [
            {
              unidadesRinde: 8,
              tiempoElaboracionHoras: 1,
              esReferencia: true,
              insumos: [
                { insumoId: sinPrecio, cantidad: 1, unidadMedidaId: unidad.l },
              ],
            },
          ],
        }),
      )
      .expect(422);
    expect(body.erroresGenerales[0]).toContain('todavía no tiene precio');

    const harina = await insumoConPrecio('Harina', 'kg', 1000);
    await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send(torta(harina))
      .expect(201);
    const { body: repetido } = await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send(torta(harina, { nombre: `${PREFIJO} TORTA` }))
      .expect(409);
    expect(repetido.errores.nombre).toBeDefined();
  });

  it('marca el campo de una unidad que no corresponde al insumo', async () => {
    const harina = await insumoConPrecio('Harina', 'kg', 1000);
    const { body } = await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send(
        torta(harina, {
          escalas: [
            {
              unidadesRinde: 8,
              tiempoElaboracionHoras: 1,
              esReferencia: true,
              insumos: [
                { insumoId: harina, cantidad: 1, unidadMedidaId: unidad.ml },
              ],
            },
          ],
        }),
      )
      .expect(422);
    expect(body.errores['escalas.0.insumos.0.unidadMedidaId']).toBeDefined();
  });

  it('modifica el precio: queda en el historial como ajuste y la presentación quitada se desactiva', async () => {
    const harina = await insumoConPrecio('Harina', 'kg', 1000);
    const { body: creado } = await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send(torta(harina))
      .expect(201);
    const entera = creado.costos.presentaciones.find(
      (p: { nombre: string }) => p.nombre === 'Entera',
    );

    await http()
      .patch(`/api/productos/${creado.id}`)
      .set(como(tokenAdmin))
      .send(
        torta(harina, {
          presentaciones: [
            {
              id: entera.id,
              nombre: 'Entera',
              unidadesBase: 8,
              precioVenta: 22000,
            },
          ],
        }),
      )
      .expect(200);

    const filas = await historial(creado.id as string);
    const deEntera = filas.filter(
      (f: { nombre: string }) => f.nombre === 'Entera',
    );
    expect(deEntera.map((f: { motivo: string }) => f.motivo)).toEqual([
      'Alta',
      'AjustePrecio',
    ]);
    expect(deEntera[0].fechaHasta).not.toBeNull();
    const [{ activo }] = await dataSource.query(
      `SELECT "activo" FROM "modalidad_producto" WHERE "productoId" = $1 AND "nombre" = 'Porción'`,
      [creado.id],
    );
    expect(activo).toBe(false);
  });

  it('cuando sube el precio de un insumo, registra el nuevo costo del producto y de la caja que lo lleva', async () => {
    const harina = await insumoConPrecio('Harina', 'kg', 1000);
    const caja = await insumoConPrecio('Caja', 'u', 300);
    const { body: producto } = await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send(torta(harina))
      .expect(201);
    const { body: pack } = await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send({
        nombre: `${PREFIJO} Pack`,
        categoriaId,
        tipoProducto: 'Compuesto',
        vendeEnVidriera: true,
        vendeEnMesaDulce: false,
        unidadBase: 'pack',
        porcentajeGastosIndirectos: 10,
        porcentajeMargen: 30,
        presentaciones: [
          { nombre: 'Pack', unidadesBase: 1, precioVenta: 3000 },
        ],
        componentes: [{ productoId: producto.id, cantidad: 2 }],
        insumosAdicionales: [
          { insumoId: caja, cantidad: 1, unidadMedidaId: unidad.u },
        ],
      })
      .expect(201);
    // 2 porciones × $687,50 + caja $300 + 10 % sobre la caja = $1.705.
    expect(pack.costos.costo.total).toBe(1705);

    await entrada(harina, 2000);

    const delProducto = await historial(producto.id as string);
    expect(
      delProducto.filter(
        (f: { motivo: string }) => f.motivo === 'CambioCostoInsumos',
      ),
    ).toHaveLength(2);
    const delPack = await historial(pack.id as string);
    expect(delPack.map((f: { motivo: string }) => f.motivo)).toEqual([
      'Alta',
      'CambioCostoInsumos',
    ]);
    // El precio de venta no cambia solo.
    expect(Number(delPack[1].precioVenta)).toBe(3000);

    // Un insumo que está en una receta activa no se puede dar de baja.
    const { body: error } = await http()
      .post(`/api/insumos/${harina}/dar-de-baja`)
      .set(como(tokenAdmin))
      .send({ confirmar: true })
      .expect(409);
    expect(error.erroresGenerales[0]).toContain(`${PREFIJO} Torta`);
  });

  it('cambia el precio por kilo de una cubierta y lo deja en el historial sin costo', async () => {
    await http()
      .get('/api/productos/cubiertas')
      .set(como(tokenEmpleado))
      .expect(403);
    const { body: antes } = await http()
      .get('/api/productos/cubiertas')
      .set(como(tokenAdmin))
      .expect(200);
    const crema = antes.find(
      (c: { cubierta: string }) => c.cubierta === 'Crema',
    );
    if (crema.precioPorKilo === null) return; // Sin el catálogo de ejemplo no hay cubiertas.

    const [{ id: modalidadId }] = await dataSource.query(
      `SELECT m."id" FROM "modalidad_producto" m JOIN "producto" p ON p."id" = m."productoId"
       WHERE p."nombre" = 'Cubierta de crema' AND m."nombre" = 'Kilo'`,
    );
    try {
      const { body } = await http()
        .patch('/api/productos/cubiertas/Crema')
        .set(como(tokenAdmin))
        .send({ precioPorKilo: crema.precioPorKilo + 1000 })
        .expect(200);
      expect(
        body.find((c: { cubierta: string }) => c.cubierta === 'Crema')
          .precioPorKilo,
      ).toBe(crema.precioPorKilo + 1000);
      const [registro] = await dataSource.query(
        `SELECT "costoTotal", "precioVenta" FROM "historial_precio_producto"
         WHERE "modalidadId" = $1 AND "fechaHasta" IS NULL`,
        [modalidadId],
      );
      expect(registro.costoTotal).toBeNull();
      await http()
        .patch('/api/productos/cubiertas/Chocolate')
        .set(como(tokenAdmin))
        .send({ precioPorKilo: 1 })
        .expect(404);
    } finally {
      await dataSource.query(
        `DELETE FROM "historial_precio_producto" WHERE "modalidadId" = $1 AND "usuarioId" IN (SELECT "id" FROM "usuario" WHERE "personaId" IN (${personas}))`,
        [modalidadId],
      );
      await dataSource.query(
        `UPDATE "historial_precio_producto" SET "fechaHasta" = NULL WHERE "id" = (SELECT "id" FROM "historial_precio_producto" WHERE "modalidadId" = $1 ORDER BY "fechaDesde" DESC LIMIT 1)`,
        [modalidadId],
      );
      await dataSource.query(
        `UPDATE "modalidad_producto" SET "precioVenta" = $1 WHERE "id" = $2`,
        [crema.precioPorKilo, modalidadId],
      );
    }
  });

  it('desactiva y reactiva un producto; la reactivación exige insumos activos', async () => {
    const harina = await insumoConPrecio('Harina', 'kg', 1000);
    const { body: creado } = await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send(torta(harina))
      .expect(201);
    await http()
      .post(`/api/productos/${creado.id}/desactivar`)
      .set(como(tokenAdmin))
      .send({ confirmar: false })
      .expect(400);
    const { body: inactivo } = await http()
      .post(`/api/productos/${creado.id}/desactivar`)
      .set(como(tokenAdmin))
      .send({ confirmar: true })
      .expect(200);
    expect(inactivo).toMatchObject({
      activo: false,
      restricciones: { reactivar: null },
    });

    // Con un insumo dado de baja, no se puede reactivar.
    await http()
      .post(`/api/insumos/${harina}/dar-de-baja`)
      .set(como(tokenAdmin))
      .send({ confirmar: true })
      .expect(200);
    const { body: error } = await http()
      .post(`/api/productos/${creado.id}/reactivar`)
      .set(como(tokenAdmin))
      .expect(409);
    expect(error.erroresGenerales[0]).toContain(`${PREFIJO} Harina`);

    await http()
      .post(`/api/insumos/${harina}/reactivar`)
      .set(como(tokenAdmin))
      .expect(200);
    const { body: activo } = await http()
      .post(`/api/productos/${creado.id}/reactivar`)
      .set(como(tokenAdmin))
      .expect(200);
    expect(activo.activo).toBe(true);
  });

  it('actualiza precios por porcentaje con vista previa, redondeo e historial', async () => {
    const harina = await insumoConPrecio('Harina', 'kg', 1000);
    const { body: creado } = await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send(torta(harina))
      .expect(201);
    const [{ redondeoPrecios: redondeoAnterior }] = await dataSource.query(
      `SELECT "redondeoPrecios" FROM "configuracion_sistema" LIMIT 1`,
    );
    await dataSource.query(
      `UPDATE "configuracion_sistema" SET "redondeoPrecios" = 100`,
    );
    try {
      const { body: vista } = await http()
        .post('/api/productos/actualizacion-precios/vista-previa')
        .set(como(tokenAdmin))
        .send({ categoriaId, porcentaje: 12.5 })
        .expect(200);
      // Porción $3.000 → $3.375 → redondeado $3.400. Entera $20.000 → $22.500.
      expect(
        vista.precios.map(
          (p: { presentacion: string; precioNuevo: number }) => [
            p.presentacion,
            p.precioNuevo,
          ],
        ),
      ).toEqual([
        ['Porción', 3400],
        ['Entera', 22500],
      ]);
      // La vista previa no cambia nada.
      const { body: ficha } = await http()
        .get(`/api/productos/${creado.id}`)
        .set(como(tokenAdmin))
        .expect(200);
      expect(
        ficha.presentaciones.map((p: { precioVenta: number }) => p.precioVenta),
      ).toEqual([3000, 20000]);

      await http()
        .post('/api/productos/actualizacion-precios')
        .set(como(tokenAdmin))
        .send({ categoriaId, porcentaje: 12.5 })
        .expect(200);
      const filas = await historial(creado.id as string);
      expect(
        filas.filter(
          (f: { motivo: string }) => f.motivo === 'ActualizacionPorcentual',
        ),
      ).toHaveLength(2);

      await http()
        .post('/api/productos/actualizacion-precios/vista-previa')
        .set(como(tokenAdmin))
        .send({ categoriaId, porcentaje: 0 })
        .expect(400);
    } finally {
      await dataSource.query(
        `UPDATE "configuracion_sistema" SET "redondeoPrecios" = $1`,
        [redondeoAnterior],
      );
    }
  });

  it('rechaza una imagen que no es JPG, PNG ni WebP', async () => {
    const harina = await insumoConPrecio('Harina', 'kg', 1000);
    const { body: creado } = await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send(torta(harina))
      .expect(201);
    const { body } = await http()
      .post(`/api/productos/${creado.id}/imagenes`)
      .set(como(tokenAdmin))
      .attach('imagen', Buffer.from('esto no es una imagen'), 'falsa.png')
      .expect(422);
    expect(body.errores.imagen).toEqual([
      'Solo se aceptan imágenes en formato JPG, PNG o WebP.',
    ]);
  });
});
