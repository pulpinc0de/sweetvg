import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { unidadesMedidaSeed } from '../src/database/seeds/unidades-medida.seed';
import { AlmacenamientoService } from '../src/integraciones/almacenamiento/almacenamiento.service';
import { CorreoService } from '../src/integraciones/correo/correo.service';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import {
  NombreRol,
  Rol,
} from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const APELLIDO = 'Vidrieraprueba';
const CLAVE = 'Clave2026';
const CORREO_EMPLEADO = 'vidriera.empleado.e2e@sweetvg.test';
const CORREO_ADMIN = 'vidriera.admin.e2e@sweetvg.test';
const PREFIJO = 'E2E Vidriera';

describe('Producción y merma de vidriera (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tokenEmpleado: string;
  let tokenAdmin: string;
  let categoriaId: string;
  const unidad: Record<string, string> = {};

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarDatos() {
    const productos = `SELECT "id" FROM "producto" WHERE "nombre" LIKE '${PREFIJO}%'`;
    const insumos = `SELECT "id" FROM "insumo" WHERE "nombre" LIKE '${PREFIJO}%'`;
    const lotes = `SELECT "id" FROM "lote_insumo" WHERE "insumoId" IN (${insumos})`;
    await dataSource.query(
      `DELETE FROM "movimiento_insumo" WHERE "loteId" IN (${lotes})`,
    );
    await dataSource.query(
      `DELETE FROM "produccion_vidriera" WHERE "productoId" IN (${productos})`,
    );
    await dataSource.query(
      `DELETE FROM "merma_vidriera" WHERE "productoId" IN (${productos})`,
    );
    await dataSource.query(
      `DELETE FROM "stock_vidriera" WHERE "productoId" IN (${productos})`,
    );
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
    await dataSource.query(
      `DELETE FROM "detalle_sdc" WHERE "insumoId" IN (${insumos})`,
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
    await limpiarDatos();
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

  /** Harina con dos lotes (2 kg que vencen antes y 5 kg después) y una torta que usa 500 g por tanda. */
  async function prepararTorta() {
    const { body: harina } = await http()
      .post('/api/insumos')
      .set(como(tokenAdmin))
      .send({
        nombre: `${PREFIJO} Harina`,
        unidadMedidaId: unidad.kg,
        esPerecedero: false,
        stockMinimo: 3,
        stockMaximo: 20,
      })
      .expect(201);
    await http()
      .post(`/api/insumos/${harina.id}/lotes`)
      .set(como(tokenAdmin))
      .send({
        cantidad: 5,
        precioUnitario: 1000,
        fechaVencimiento: '2030-12-31',
      })
      .expect(201);
    await http()
      .post(`/api/insumos/${harina.id}/lotes`)
      .set(como(tokenAdmin))
      .send({
        cantidad: 2,
        precioUnitario: 1000,
        fechaVencimiento: '2029-06-30',
      })
      .expect(201);
    await http()
      .post('/api/productos')
      .set(como(tokenAdmin))
      .send({
        nombre: `${PREFIJO} Torta`,
        categoriaId,
        tipoProducto: 'Elaborado',
        vendeEnVidriera: true,
        vendeEnMesaDulce: false,
        unidadBase: 'porción',
        porcentajeGastosIndirectos: 0,
        porcentajeMargen: 50,
        presentaciones: [
          { nombre: 'Porción', unidadesBase: 1, precioVenta: 3000 },
          { nombre: 'Entera', unidadesBase: 8, precioVenta: 20000 },
        ],
        escalas: [
          {
            unidadesRinde: 8,
            tiempoElaboracionHoras: 1,
            esReferencia: true,
            insumos: [
              { insumoId: harina.id, cantidad: 500, unidadMedidaId: unidad.g },
            ],
          },
        ],
      })
      .expect(201);
    const { body: productos } = await http()
      .get('/api/stock-vidriera/produccion/productos')
      .query({ busqueda: `${PREFIJO} Torta` })
      .set(como(tokenEmpleado))
      .expect(200);
    return { harinaId: harina.id as string, torta: productos[0] };
  }

  const lotesDe = (insumoId: string) =>
    dataSource.query(
      `SELECT "cantidadRestante", "estado" FROM "lote_insumo" WHERE "insumoId" = $1 ORDER BY "fechaVencimiento"`,
      [insumoId],
    );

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
      // La cotización automática (MI-02) manda correos: en la prueba no sale nada a internet.
      .overrideProvider(CorreoService)
      .useValue({ enviar: () => Promise.resolve() })
      .overrideProvider(AlmacenamientoService)
      .useValue({ guardar: () => Promise.resolve() })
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
    tokenEmpleado = await crearUsuario('Empleado', 'Ema', CORREO_EMPLEADO);
    tokenAdmin = await crearUsuario('Administrador', 'Ada', CORREO_ADMIN);
  }, 60_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  beforeEach(() => limpiarDatos());

  it('muestra lo que se va a descontar antes de confirmar, sin cambiar nada', async () => {
    const { harinaId, torta } = await prepararTorta();
    const { body } = await http()
      .post('/api/stock-vidriera/produccion/calcular')
      .set(como(tokenEmpleado))
      .send({
        productoId: torta.id,
        escalaId: torta.escalas[0].id,
        cantidadEscalas: 3,
      })
      .expect(200);
    expect(body).toMatchObject({
      unidadesAAgregar: 24,
      sePuedeRegistrar: true,
      insumos: [
        expect.objectContaining({
          necesario: 1.5,
          disponible: 7,
          alcanza: true,
        }),
      ],
    });
    expect(
      (await lotesDe(harinaId)).map((l: { cantidadRestante: string }) =>
        Number(l.cantidadRestante),
      ),
    ).toEqual([2, 5]);
  });

  it('el empleado registra la producción: suma stock y descuenta los insumos por FEFO', async () => {
    const { harinaId, torta } = await prepararTorta();
    const { body } = await http()
      .post('/api/stock-vidriera/produccion')
      .set(como(tokenEmpleado))
      .send({
        productoId: torta.id,
        escalaId: torta.escalas[0].id,
        cantidadEscalas: 5,
      })
      .expect(201);
    // 5 tandas × 500 g = 2,5 kg: se agota el lote que vence antes (2 kg) y se toma 0,5 del otro.
    expect(body).toMatchObject({
      unidadesAgregadas: 40,
      stockNuevo: 40,
      desglose: [{ presentacion: 'Entera', cantidad: 5 }],
    });
    expect(await lotesDe(harinaId)).toEqual([
      { cantidadRestante: '0.000', estado: 'Agotado' },
      { cantidadRestante: '4.500', estado: 'Vigente' },
    ]);
    const [{ count }] = await dataSource.query(
      `SELECT count(*) FROM "movimiento_insumo" WHERE "produccionVidrieraId" IS NOT NULL
       AND "loteId" IN (SELECT "id" FROM "lote_insumo" WHERE "insumoId" = $1)`,
      [harinaId],
    );
    expect(Number(count)).toBe(2);
  });

  it('no registra nada si no alcanzan los insumos, y avisa cuando cruzan el mínimo', async () => {
    const { harinaId, torta } = await prepararTorta();
    const { body: error } = await http()
      .post('/api/stock-vidriera/produccion')
      .set(como(tokenEmpleado))
      .send({
        productoId: torta.id,
        escalaId: torta.escalas[0].id,
        cantidadEscalas: 20,
      })
      .expect(409);
    expect(error.erroresGenerales[0]).toContain('faltan 3 kg');
    expect(
      (await lotesDe(harinaId)).map((l: { cantidadRestante: string }) =>
        Number(l.cantidadRestante),
      ),
    ).toEqual([2, 5]);
    const [{ count }] = await dataSource.query(
      `SELECT count(*) FROM "produccion_vidriera" WHERE "productoId" = $1`,
      [torta.id],
    );
    expect(Number(count)).toBe(0);

    // 7 kg → 2,5 kg: baja del mínimo de 3 kg.
    const { body } = await http()
      .post('/api/stock-vidriera/produccion')
      .set(como(tokenEmpleado))
      .send({
        productoId: torta.id,
        escalaId: torta.escalas[0].id,
        cantidadEscalas: 9,
      })
      .expect(201);
    expect(body.avisos[0]).toContain('por debajo de su stock mínimo');
  });

  it('registra una merma con motivo y no deja pasar del stock', async () => {
    const { torta } = await prepararTorta();
    await http()
      .post('/api/stock-vidriera/produccion')
      .set(como(tokenEmpleado))
      .send({
        productoId: torta.id,
        escalaId: torta.escalas[0].id,
        cantidadEscalas: 1,
      })
      .expect(201);

    await http()
      .post('/api/stock-vidriera/mermas')
      .set(como(tokenEmpleado))
      .send({ productoId: torta.id, cantidad: 2, motivo: '' })
      .expect(400);
    const { body: demasiado } = await http()
      .post('/api/stock-vidriera/mermas')
      .set(como(tokenEmpleado))
      .send({ productoId: torta.id, cantidad: 9, motivo: 'Se cayó la bandeja' })
      .expect(422);
    expect(demasiado.errores.cantidad[0]).toContain('hay 8 porción');

    const { body } = await http()
      .post('/api/stock-vidriera/mermas')
      .set(como(tokenEmpleado))
      .send({ productoId: torta.id, cantidad: 3, motivo: 'Se cayó la bandeja' })
      .expect(201);
    expect(body.stockNuevo).toBe(5);
    const [merma] = await dataSource.query(
      `SELECT "cantidad", "motivo" FROM "merma_vidriera" WHERE "productoId" = $1`,
      [torta.id],
    );
    expect(merma).toEqual({ cantidad: 3, motivo: 'Se cayó la bandeja' });
  });
});
