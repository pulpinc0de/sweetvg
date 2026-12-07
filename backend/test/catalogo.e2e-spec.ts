import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import { CategoriaProducto } from '../src/modules/inventario-catalogo/productos/entities/categoria-producto.entity';
import { ComponenteProducto } from '../src/modules/inventario-catalogo/productos/entities/componente-producto.entity';
import { ModalidadProducto } from '../src/modules/inventario-catalogo/productos/entities/modalidad-producto.entity';
import {
  Producto,
  TipoProducto,
} from '../src/modules/inventario-catalogo/productos/entities/producto.entity';
import {
  CanalOrigenVenta,
  EstadoVenta,
  Venta,
} from '../src/modules/punto-venta/ventas/entities/venta.entity';
import { DetalleVenta } from '../src/modules/punto-venta/ventas/entities/detalle-venta.entity';
import { StockVidriera } from '../src/modules/inventario-catalogo/stock-vidriera/entities/stock-vidriera.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

/** Todo lo que crea esta prueba lleva este prefijo, para no mezclarse con el catálogo de ejemplo. */
const PREFIJO = 'Prueba E2E Catalogo';
const APELLIDO = 'Catalogopublicoprueba';
const CORREO_CLIENTE = 'catalogo.cliente.e2e@sweetvg.test';
const CLAVE = 'Clave2026';

describe('Catálogo público (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  let tokenCliente: string;
  const http = () => request(app.getHttpServer());
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;

  async function limpiarCliente() {
    await dataSource.query(
      `DELETE FROM "sesion" WHERE "usuarioId" IN (SELECT "id" FROM "usuario" WHERE "personaId" IN (${personas}))`,
    );
    await dataSource.query(
      `DELETE FROM "usuario" WHERE "personaId" IN (${personas})`,
    );
    await dataSource.query(`DELETE FROM "cliente" WHERE "id" IN (${personas})`);
    await dataSource.query(`DELETE FROM "persona" WHERE "id" IN (${personas})`);
  }

  async function limpiar() {
    const productos = `SELECT "id" FROM "producto" WHERE "nombre" LIKE '${PREFIJO}%'`;
    // Las ventas de prueba son del cliente de prueba; borrarlas borra sus renglones.
    await dataSource.query(
      `DELETE FROM "venta" WHERE "clienteId" IN (${personas})`,
    );
    await dataSource.query(
      `DELETE FROM "stock_vidriera" WHERE "productoId" IN (${productos})`,
    );
    await dataSource.query(
      `DELETE FROM "componente_producto" WHERE "productoId" IN (${productos}) OR "componenteId" IN (${productos})`,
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

  async function crearProducto(
    categoria: CategoriaProducto,
    nombre: string,
    opciones: Partial<Producto> = {},
    presentaciones: {
      nombre: string;
      unidadesBase: number;
      precio: number;
      activo?: boolean;
    }[] = [{ nombre: 'Porción', unidadesBase: 1, precio: 3000 }],
  ) {
    const producto = await dataSource.getRepository(Producto).save({
      nombre: `${PREFIJO} ${nombre}`,
      tipoProducto: TipoProducto.Elaborado,
      unidadBase: 'porción',
      vendeEnVidriera: true,
      categoria,
      ...opciones,
    });
    for (const p of presentaciones) {
      await dataSource.getRepository(ModalidadProducto).save({
        nombre: p.nombre,
        unidadesBase: p.unidadesBase,
        precioVenta: p.precio,
        activo: p.activo ?? true,
        producto,
      });
    }
    return producto;
  }

  async function darStock(producto: Producto, cantidad: number) {
    await dataSource.getRepository(StockVidriera).save({
      cantidadDisponible: cantidad,
      fechaUltimaActualizacion: new Date(),
      productoId: producto.id,
    });
  }

  let categoria: CategoriaProducto;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    dataSource = app.get(DataSource);

    await limpiar();
    await limpiarCliente();
    const persona = await dataSource.getRepository(Persona).save({
      nombre: 'Cata',
      apellido: APELLIDO,
      telefono: null,
      email: CORREO_CLIENTE,
    });
    await dataSource.getRepository(Usuario).save({
      persona,
      rol: await dataSource
        .getRepository(Rol)
        .findOneByOrFail({ nombre: 'Cliente' }),
      contrasena: await hashearContrasena(CLAVE),
      activo: true,
    });
    await dataSource.getRepository(Cliente).save({
      id: persona.id,
      estado: 'Activo',
      fechaRegistro: '2026-01-01',
      canalAlta: 'Online',
    });
    tokenCliente = (
      await http()
        .post('/api/auth/tienda/login')
        .send({ email: CORREO_CLIENTE, contrasena: CLAVE })
        .expect(200)
    ).body.token as string;
    categoria = await dataSource.getRepository(CategoriaProducto).save({
      nombre: `${PREFIJO} Tortas`,
      descripcion: null,
    });

    const conStock = await crearProducto(categoria, 'Con stock', {}, [
      { nombre: 'Porción', unidadesBase: 1, precio: 3000 },
      { nombre: 'Entera', unidadesBase: 8, precio: 24000 },
      { nombre: 'Retirada', unidadesBase: 2, precio: 5000, activo: false },
    ]);
    await darStock(conStock, 5);

    await crearProducto(categoria, 'Sin stock');
    await crearProducto(categoria, 'Desactivada', { activo: false });
    await crearProducto(categoria, 'Solo mesa dulce', {
      vendeEnVidriera: false,
      vendeEnMesaDulce: true,
    });

    const caja = await crearProducto(
      categoria,
      'Caja',
      { tipoProducto: TipoProducto.Compuesto, unidadBase: 'caja' },
      [{ nombre: 'Caja', unidadesBase: 1, precio: 9000 }],
    );
    await dataSource.getRepository(ComponenteProducto).save({
      cantidad: 2,
      producto: caja,
      componente: conStock,
    });
  });

  afterAll(async () => {
    await limpiar();
    await limpiarCliente();
    await app.close();
  });

  /** Con sesión de cliente: ve precios y disponibilidad. */
  const consultar = (query: Record<string, string> = {}) =>
    http()
      .get('/api/catalogo')
      .set({ Authorization: `Bearer ${tokenCliente}` })
      .query({ busqueda: PREFIJO, ...query });

  it('cualquiera puede consultarlo, pero sin sesión no ve precios ni disponibilidad', async () => {
    const { body } = await http()
      .get('/api/catalogo')
      .query({ busqueda: PREFIJO })
      .expect(200);
    expect(body.conPrecios).toBe(false);
    const producto = body.categorias[0].productos[1];
    expect(producto.disponible).toBeNull();
    expect(producto.presentaciones[0]).toMatchObject({
      precio: null,
      disponible: null,
    });

    const conSesion = await consultar().expect(200);
    expect(conSesion.body.conPrecios).toBe(true);
  });

  it('muestra solo los productos activos de vidriera, con su precio y disponibilidad', async () => {
    const { body } = await consultar().expect(200);

    const nombres = body.categorias[0].productos.map(
      (p: { nombre: string }) => p.nombre,
    );
    expect(nombres).toEqual([
      `${PREFIJO} Caja`,
      `${PREFIJO} Con stock`,
      `${PREFIJO} Sin stock`,
    ]);

    const conStock = body.categorias[0].productos[1];
    // Solo las presentaciones activas, de la más chica a la más grande.
    expect(
      conStock.presentaciones.map((p: { nombre: string }) => p.nombre),
    ).toEqual(['Porción', 'Entera']);
    expect(conStock.presentaciones[0]).toMatchObject({
      precio: 3000,
      disponible: true,
    });
    expect(conStock.presentaciones[1]).toMatchObject({
      precio: 24000,
      disponible: false,
    });
  });

  it('un producto sin stock se muestra igual, como no disponible', async () => {
    const { body } = await consultar().expect(200);
    const sinStock = body.categorias[0].productos.find(
      (p: { nombre: string }) => p.nombre === `${PREFIJO} Sin stock`,
    );
    expect(sinStock.disponible).toBe(false);
  });

  it('una caja depende del stock de sus componentes (5 porciones alcanzan para 2 cajas)', async () => {
    const { body } = await consultar().expect(200);
    const caja = body.categorias[0].productos.find(
      (p: { nombre: string }) => p.nombre === `${PREFIJO} Caja`,
    );
    expect(caja.disponible).toBe(true);
  });

  it('filtra por categoría', async () => {
    const { body } = await consultar({ categoriaId: categoria.id }).expect(200);
    expect(body.categorias).toHaveLength(1);

    const otra = await consultar({
      categoriaId: '00000000-0000-4000-8000-000000000000',
    }).expect(200);
    expect(otra.body.categorias).toEqual([]);
  });

  it('un filtro de categoría inválido responde con el error junto al campo', async () => {
    const { body } = await http()
      .get('/api/catalogo')
      .query({ categoriaId: 'no-es-un-id' })
      .expect(400);
    expect(body.errores.categoriaId).toBeDefined();
  });
  describe('más vendidos', () => {
    /** Registra una venta del mostrador con una sola línea. */
    async function venderDe(
      producto: Producto,
      cantidad: number,
      estado: EstadoVenta = EstadoVenta.Activa,
    ) {
      const [{ siguiente }] = await dataSource.query<{ siguiente: number }[]>(
        `SELECT COALESCE(MAX("numeroVenta"), 0) + 1 AS siguiente FROM "venta"`,
      );
      const venta = await dataSource.getRepository(Venta).save({
        numeroVenta: siguiente,
        fechaHora: new Date(),
        montoTotal: 3000 * cantidad,
        canalOrigen: CanalOrigenVenta.Presencial,
        estado,
        cliente: await dataSource
          .getRepository(Cliente)
          .findOneByOrFail({ persona: { apellido: APELLIDO } }),
      });
      const modalidad = await dataSource
        .getRepository(ModalidadProducto)
        .findOneByOrFail({ producto: { id: producto.id } });
      await dataSource.getRepository(DetalleVenta).save({
        cantidad,
        precioUnitario: 3000,
        venta,
        producto,
        modalidad,
      });
    }

    it('lista primero lo más comprado, sin contar ventas anuladas, y sin sesión no da precios', async () => {
      const masComprado = await dataSource
        .getRepository(Producto)
        .findOneByOrFail({ nombre: `${PREFIJO} Con stock` });
      const anulada = await dataSource
        .getRepository(Producto)
        .findOneByOrFail({ nombre: `${PREFIJO} Sin stock` });
      const caja = await dataSource
        .getRepository(Producto)
        .findOneByOrFail({ nombre: `${PREFIJO} Caja` });
      await venderDe(masComprado, 900000);
      await venderDe(caja, 2);
      await venderDe(anulada, 990000, EstadoVenta.Anulada);

      const { body } = await http()
        .get('/api/catalogo/mas-vendidos')
        .expect(200);

      expect(body.conPrecios).toBe(false);
      expect(body.productos.length).toBeLessThanOrEqual(4);
      expect(body.productos[0]).toMatchObject({
        nombre: `${PREFIJO} Con stock`,
        disponible: null,
      });
      expect(body.productos[0].presentaciones[0].precio).toBeNull();
      // La venta anulada (990000 unidades) no cuenta: el segundo es la caja, que sí se vendió.
      expect(body.productos[1].id).toBe(caja.id);
      expect(body.productos[1].id).not.toBe(anulada.id);

      const conSesion = await http()
        .get('/api/catalogo/mas-vendidos')
        .set({ Authorization: `Bearer ${tokenCliente}` })
        .expect(200);
      expect(conSesion.body.productos[0].presentaciones[0].precio).toBe(3000);
    });

    it('"Tus favoritos" es solo para clientes con sesión y muestra lo que más compraron', async () => {
      await http().get('/api/catalogo/favoritos').expect(401);

      const { body } = await http()
        .get('/api/catalogo/favoritos')
        .set({ Authorization: `Bearer ${tokenCliente}` })
        .expect(200);

      expect(body.conPrecios).toBe(true);
      expect(body.productos[0]).toMatchObject({ nombre: `${PREFIJO} Con stock` });
      expect(body.productos[0].presentaciones[0].precio).toBe(3000);
    });
  });
});
