import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import { CategoriaProducto } from '../src/modules/inventario-catalogo/productos/entities/categoria-producto.entity';
import { ModalidadProducto } from '../src/modules/inventario-catalogo/productos/entities/modalidad-producto.entity';
import {
  Producto,
  TipoProducto,
} from '../src/modules/inventario-catalogo/productos/entities/producto.entity';
import { StockVidriera } from '../src/modules/inventario-catalogo/stock-vidriera/entities/stock-vidriera.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const PREFIJO = 'Prueba E2E Carrito';
const CORREO_A = 'carrito.a.e2e@sweetvg.test';
const CORREO_B = 'carrito.b.e2e@sweetvg.test';
const CLAVE = 'Clave2026';

describe('Carrito (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let producto: Producto;
  let porcion: ModalidadProducto;
  let entera: ModalidadProducto;
  let tokenA: string;
  let tokenB: string;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function limpiar() {
    const personas = `SELECT "id" FROM "persona" WHERE "email" IN ('${CORREO_A}', '${CORREO_B}')`;
    const productos = `SELECT "id" FROM "producto" WHERE "nombre" LIKE '${PREFIJO}%'`;
    await dataSource.query(
      `DELETE FROM "carrito_online" WHERE "clienteId" IN (${personas})`,
    );
    await dataSource.query(
      `DELETE FROM "usuario" WHERE "personaId" IN (${personas})`,
    );
    await dataSource.query(`DELETE FROM "cliente" WHERE "id" IN (${personas})`);
    await dataSource.query(`DELETE FROM "persona" WHERE "id" IN (${personas})`);
    await dataSource.query(
      `DELETE FROM "stock_vidriera" WHERE "productoId" IN (${productos})`,
    );
    await dataSource.query(
      `DELETE FROM "modalidad_producto" WHERE "productoId" IN (${productos})`,
    );
    await dataSource.query(
      `DELETE FROM "producto" WHERE "nombre" LIKE '${PREFIJO}%'`,
    );
    await dataSource.query(
      `DELETE FROM "categoria_producto" WHERE "nombre" LIKE '${PREFIJO}%'`,
    );
  }

  async function crearCliente(email: string, nombre: string): Promise<string> {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: 'Cliente' });
    const persona = await dataSource
      .getRepository(Persona)
      .save({ nombre, apellido: 'Carrito', telefono: null, email });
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
    return body.token as string;
  }

  const agregar = (token: string, modalidadId: string, cantidad: number) =>
    http()
      .post('/api/carrito/items')
      .set(como(token))
      .send({ modalidadId, cantidad });

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    dataSource = app.get(DataSource);

    await limpiar();
    const categoria = await dataSource
      .getRepository(CategoriaProducto)
      .save({ nombre: `${PREFIJO} Tortas`, descripcion: null });
    producto = await dataSource.getRepository(Producto).save({
      nombre: `${PREFIJO} Torta`,
      tipoProducto: TipoProducto.Elaborado,
      unidadBase: 'porción',
      vendeEnVidriera: true,
      categoria,
    });
    porcion = await dataSource.getRepository(ModalidadProducto).save({
      nombre: 'Porción',
      unidadesBase: 1,
      precioVenta: 3000,
      producto,
    });
    entera = await dataSource.getRepository(ModalidadProducto).save({
      nombre: 'Entera',
      unidadesBase: 8,
      precioVenta: 24000,
      producto,
    });
    // 20 porciones: alcanzan para 2 tortas enteras y 4 porciones, o cualquier mezcla.
    await dataSource.getRepository(StockVidriera).save({
      cantidadDisponible: 20,
      fechaUltimaActualizacion: new Date(),
      productoId: producto.id,
    });

    tokenA = await crearCliente(CORREO_A, 'Ana');
    tokenB = await crearCliente(CORREO_B, 'Beto');
  }, 60_000);

  afterAll(async () => {
    await limpiar();
    await app.close();
  });

  it('sin sesión no se puede usar el carrito', async () => {
    const { body } = await http().get('/api/carrito').expect(401);
    expect(body.codigo).toBe('SESION_REQUERIDA');
  });

  it('un cliente que nunca agregó nada ve el carrito vacío', async () => {
    const { body } = await http()
      .get('/api/carrito')
      .set(como(tokenB))
      .expect(200);
    expect(body).toEqual({ items: [], cantidadTotal: 0, total: 0 });
  });

  it('agregar muestra el precio individual, el subtotal y el total', async () => {
    const { body } = await agregar(tokenA, porcion.id, 2).expect(200);

    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      nombre: `${PREFIJO} Torta`,
      presentacion: 'Porción',
      cantidad: 2,
      precioUnitario: 3000,
      subtotal: 6000,
      aviso: null,
    });
    expect(body.cantidadTotal).toBe(2);
    expect(body.total).toBe(6000);
  });

  it('agregar de nuevo la misma presentación suma la cantidad en el mismo ítem', async () => {
    const { body } = await agregar(tokenA, porcion.id, 1).expect(200);

    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ cantidad: 3, subtotal: 9000 });
    expect(body.total).toBe(9000);
  });

  it('con varias presentaciones, el total es la suma de los subtotales', async () => {
    const { body } = await agregar(tokenA, entera.id, 1).expect(200);

    expect(body.items).toHaveLength(2);
    expect(body.items.map((i: { subtotal: number }) => i.subtotal)).toEqual(
      expect.arrayContaining([9000, 24000]),
    );
    expect(body.cantidadTotal).toBe(4);
    expect(body.total).toBe(33000);
  });

  it('el stock se comparte entre las presentaciones del mismo producto', async () => {
    // Ya hay 3 porciones + 1 entera (8) = 11 de 20. Otra entera más (19) alcanza; dos más (27) no.
    const { body } = await agregar(tokenA, entera.id, 2).expect(422);

    expect(body.errores.cantidad[0]).toBe(
      'Sin stock disponible. Todavía podés agregar 1 más.',
    );
  });

  it('modificar la cantidad actualiza el subtotal y el total', async () => {
    const carrito = await http()
      .get('/api/carrito')
      .set(como(tokenA))
      .expect(200);
    const idPorcion = carrito.body.items.find(
      (i: { presentacion: string }) => i.presentacion === 'Porción',
    ).id;

    const { body } = await http()
      .patch(`/api/carrito/items/${idPorcion}`)
      .set(como(tokenA))
      .send({ cantidad: 5 })
      .expect(200);

    const item = body.items.find((i: { id: string }) => i.id === idPorcion);
    expect(item).toMatchObject({ cantidad: 5, subtotal: 15000 });
    expect(body.total).toBe(39000);
  });

  it('modificar a una cantidad que supera el stock informa el máximo', async () => {
    const carrito = await http()
      .get('/api/carrito')
      .set(como(tokenA))
      .expect(200);
    const idPorcion = carrito.body.items.find(
      (i: { presentacion: string }) => i.presentacion === 'Porción',
    ).id;

    // Con una entera en el carrito (8), quedan 12 porciones.
    const { body } = await http()
      .patch(`/api/carrito/items/${idPorcion}`)
      .set(como(tokenA))
      .send({ cantidad: 13 })
      .expect(422);

    expect(body.errores.cantidad[0]).toBe(
      'Sin stock suficiente. La cantidad máxima es 12.',
    );
  });

  it('las cantidades inválidas se rechazan con el error junto al campo', async () => {
    const carrito = await http()
      .get('/api/carrito')
      .set(como(tokenA))
      .expect(200);
    const id = carrito.body.items[0].id;

    const cero = await http()
      .patch(`/api/carrito/items/${id}`)
      .set(como(tokenA))
      .send({ cantidad: 0 })
      .expect(400);
    expect(cero.body.errores.cantidad[0]).toBe(
      'Ingresá una cantidad mayor a cero.',
    );

    const decimal = await agregar(tokenA, porcion.id, 1.5).expect(400);
    expect(decimal.body.errores.cantidad).toBeDefined();

    const sinPresentacion = await http()
      .post('/api/carrito/items')
      .set(como(tokenA))
      .send({ modalidadId: 'no-es-un-id', cantidad: 1 })
      .expect(400);
    expect(sinPresentacion.body.errores.modalidadId).toBeDefined();
  });

  it('un cliente no puede tocar los ítems del carrito de otro', async () => {
    const carrito = await http()
      .get('/api/carrito')
      .set(como(tokenA))
      .expect(200);
    const id = carrito.body.items[0].id;

    // Beto ni siquiera tiene carrito: el ítem de Ana no existe para él.
    const modificar = await http()
      .patch(`/api/carrito/items/${id}`)
      .set(como(tokenB))
      .send({ cantidad: 1 })
      .expect(404);
    expect(modificar.body.erroresGenerales[0]).toBe(
      'Ese producto ya no está en tu carrito.',
    );
    await http()
      .delete(`/api/carrito/items/${id}`)
      .set(como(tokenB))
      .expect(404);

    // El carrito de Ana sigue igual.
    const luego = await http()
      .get('/api/carrito')
      .set(como(tokenA))
      .expect(200);
    expect(luego.body.items).toHaveLength(2);
  });

  it('quitar un ítem lo saca y recalcula el total; quitarlo otra vez avisa que ya no está', async () => {
    const carrito = await http()
      .get('/api/carrito')
      .set(como(tokenA))
      .expect(200);
    const idEntera = carrito.body.items.find(
      (i: { presentacion: string }) => i.presentacion === 'Entera',
    ).id;

    const { body } = await http()
      .delete(`/api/carrito/items/${idEntera}`)
      .set(como(tokenA))
      .expect(200);
    expect(body.items).toHaveLength(1);
    expect(body.total).toBe(15000);

    const otraVez = await http()
      .delete(`/api/carrito/items/${idEntera}`)
      .set(como(tokenA))
      .expect(404);
    expect(otraVez.body.erroresGenerales[0]).toBe(
      'Ese producto ya no está en tu carrito.',
    );
  });

  it('un producto desactivado se marca en el carrito y ya no se puede agregar', async () => {
    await dataSource
      .getRepository(Producto)
      .update(producto.id, { activo: false });

    const { body } = await http()
      .get('/api/carrito')
      .set(como(tokenA))
      .expect(200);
    expect(body.items[0].aviso).toBe('Este producto ya no está disponible.');

    const agregado = await agregar(tokenA, porcion.id, 1).expect(409);
    expect(agregado.body.erroresGenerales[0]).toBe(
      'Este producto ya no está disponible.',
    );

    // Igual se puede sacar del carrito.
    const quitado = await http()
      .delete(`/api/carrito/items/${body.items[0].id}`)
      .set(como(tokenA))
      .expect(200);
    expect(quitado.body.items).toEqual([]);
    expect(quitado.body.total).toBe(0);
  });
});
