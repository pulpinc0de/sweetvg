import { INestApplication } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { configuracionSeed } from '../src/database/seeds/configuracion.seed';
import { mediosPagoSeed } from '../src/database/seeds/medios-pago.seed';
import {
  CorreoService,
  type MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import {
  MercadoPagoService,
  type DatosDeCobro,
} from '../src/integraciones/mercadopago/mercadopago.service';
import { Cliente } from '../src/modules/clientes/entities/cliente.entity';
import { HistorialPrecioProducto } from '../src/modules/inventario-catalogo/precios/entities/historial-precio-producto.entity';
import { CategoriaProducto } from '../src/modules/inventario-catalogo/productos/entities/categoria-producto.entity';
import { ModalidadProducto } from '../src/modules/inventario-catalogo/productos/entities/modalidad-producto.entity';
import {
  Producto,
  TipoProducto,
} from '../src/modules/inventario-catalogo/productos/entities/producto.entity';
import { StockVidriera } from '../src/modules/inventario-catalogo/stock-vidriera/entities/stock-vidriera.entity';
import { CampanaReactivacion } from '../src/modules/reportes-automatizaciones/automatizaciones/campana-reactivacion/entities/campana-reactivacion.entity';
import { ClienteCampana } from '../src/modules/reportes-automatizaciones/automatizaciones/campana-reactivacion/entities/cliente-campana.entity';
import { EjecucionCampana } from '../src/modules/reportes-automatizaciones/automatizaciones/campana-reactivacion/entities/ejecucion-campana.entity';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import {
  NombreRol,
  Rol,
} from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

/** Todo lo de esta prueba lleva este prefijo o este apellido, para encontrarlo y borrarlo. */
const PREFIJO = 'Prueba E2E Cupon';
const APELLIDO = 'Cuponprueba';
const CLAVE = 'Clave2026';
const CORREO_ANA = 'cupon.ana.e2e@sweetvg.test';
const CORREO_BETO = 'cupon.beto.e2e@sweetvg.test';
const CORREO_ADMIN = 'cupon.admin.e2e@sweetvg.test';
const CODIGO_ANA = 'E2EANA23';
const CODIGO_VENCIDO = 'E2EBETO4';
const DIA = 24 * 60 * 60 * 1000;

describe('Cupón de la campaña de reactivación (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  const cobros: DatosDeCobro[] = [];
  let tokenAdmin: string;
  let tokenAna: string;
  let anaId: string;
  let betoId: string;
  let cuponAnaId: string;
  let ejecucionId: string;
  /** Porción de torta: $3.000, cuesta $1.000. */
  let porcion: ModalidadProducto;
  /** Torta entera: $24.000, cuesta $23.000 (el 10% se recorta a $1.000). */
  let entera: ModalidadProducto;
  /** Porción de tarta: otra categoría, el cupón no le descuenta. */
  let tarta: ModalidadProducto;

  const http = () => request(app.getHttpServer());
  const como = (token: string) => ({ Authorization: `Bearer ${token}` });
  const personas = `SELECT "id" FROM "persona" WHERE "apellido" = '${APELLIDO}'`;
  const productos = `SELECT "id" FROM "producto" WHERE "nombre" LIKE '${PREFIJO}%'`;
  const modalidades = `SELECT "id" FROM "modalidad_producto" WHERE "productoId" IN (${productos})`;

  async function limpiarVentas() {
    const ventas = `SELECT "id" FROM "venta" WHERE "clienteId" IN (${personas}) OR "empleadoId" IN (${personas})`;
    await dataSource.query(`DELETE FROM "pago" WHERE "ventaId" IN (${ventas})`);
    await dataSource.query(
      `DELETE FROM "detalle_venta" WHERE "ventaId" IN (${ventas})`,
    );
    await dataSource.query(
      `DELETE FROM "venta" WHERE "clienteId" IN (${personas}) OR "empleadoId" IN (${personas})`,
    );
    await dataSource.query(
      `DELETE FROM "item_carrito" WHERE "carritoId" IN (SELECT "id" FROM "carrito_online" WHERE "clienteId" IN (${personas}))`,
    );
    await dataSource.query(
      `DELETE FROM "carrito_online" WHERE "clienteId" IN (${personas})`,
    );
  }

  async function limpiarTodo() {
    await limpiarVentas();
    await dataSource.query(
      `DELETE FROM "cliente_campana" WHERE "clienteId" IN (${personas})`,
    );
    if (ejecucionId) {
      await dataSource.query(
        `DELETE FROM "ejecucion_campana" WHERE "id" = $1`,
        [ejecucionId],
      );
    }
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
    await dataSource.query(
      `DELETE FROM "historial_precio_producto" WHERE "modalidadId" IN (${modalidades})`,
    );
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

  async function crearPersona(
    rolNombre: NombreRol,
    nombre: string,
    email: string,
  ): Promise<{ id: string; token: string }> {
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
    if (rolNombre === NombreRol.Cliente) {
      await dataSource.getRepository(Cliente).save({
        id: persona.id,
        estado: 'Activo',
        fechaRegistro: '2020-01-01',
        canalAlta: 'Online',
        fechaUltimaCompra: '2020-06-01',
      });
    } else {
      await dataSource
        .getRepository(Empleado)
        .save({ id: persona.id, fechaAlta: '2026-01-01', primerLogin: false });
    }
    const ruta =
      rolNombre === NombreRol.Cliente
        ? '/api/auth/tienda/login'
        : '/api/auth/panel/login';
    const { body } = await http()
      .post(ruta)
      .send({ email, contrasena: CLAVE })
      .expect(200);
    return { id: persona.id, token: body.token as string };
  }

  async function crearProducto(
    nombre: string,
    categoria: CategoriaProducto,
    presentaciones: {
      nombre: string;
      unidades: number;
      precio: number;
      costo: number;
    }[],
  ): Promise<ModalidadProducto[]> {
    const producto = await dataSource.getRepository(Producto).save({
      nombre: `${PREFIJO} ${nombre}`,
      tipoProducto: TipoProducto.Elaborado,
      unidadBase: 'porción',
      vendeEnVidriera: true,
      categoria,
    });
    await dataSource.getRepository(StockVidriera).save({
      cantidadDisponible: 100,
      fechaUltimaActualizacion: new Date(),
      productoId: producto.id,
    });
    const creadas: ModalidadProducto[] = [];
    for (const p of presentaciones) {
      const modalidad = await dataSource.getRepository(ModalidadProducto).save({
        nombre: p.nombre,
        unidadesBase: p.unidades,
        precioVenta: p.precio,
        producto,
      });
      await dataSource.getRepository(HistorialPrecioProducto).save({
        modalidad,
        costoTotal: p.costo,
        precioVenta: p.precio,
        fechaDesde: new Date('2026-01-01T00:00:00Z'),
        fechaHasta: null,
        motivo: 'Alta',
      });
      creadas.push(modalidad);
    }
    return creadas;
  }

  const calcular = (datos: Record<string, unknown>) =>
    http()
      .post('/api/punto-venta/ventas/calcular')
      .set(como(tokenAdmin))
      .send(datos);

  const registrar = (datos: Record<string, unknown>) =>
    http().post('/api/punto-venta/ventas').set(como(tokenAdmin)).send(datos);

  /** 2 porciones de torta + 1 torta entera + 1 porción de tarta = $32.000. */
  const venta = () => [
    { modalidadId: porcion.id, cantidad: 2 },
    { modalidadId: entera.id, cantidad: 1 },
    { modalidadId: tarta.id, cantidad: 1 },
  ];

  const cuponDeAna = () =>
    dataSource.getRepository(ClienteCampana).findOneOrFail({
      where: { id: cuponAnaId },
      relations: { ventaCupon: true },
    });

  async function primerRetiro() {
    const { body } = await http()
      .get('/api/compras/horarios-retiro')
      .set(como(tokenAna))
      .expect(200);
    const dia = body.dias.find((d: { horas: string[] }) => d.horas.length > 0);
    return { fecha: dia.fecha as string, hora: dia.horas[0] as string };
  }

  beforeAll(async () => {
    let orden = 0;
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MercadoPagoService)
      .useValue({
        crearCobro: (datos: DatosDeCobro) => {
          cobros.push(datos);
          orden++;
          return Promise.resolve({
            idOrden: `ord-cupon-${orden}`,
            urlPago: 'http://mercadopago.test/pagar',
          });
        },
        cancelarOrden: () => Promise.resolve(),
        obtenerOrden: (id: string) =>
          Promise.resolve({
            id,
            estado: 'pendiente',
            montoPagado: 0,
            referenciaExterna: null,
          }),
        verificarFirma: () => false,
      })
      .overrideProvider(CorreoService)
      .useValue({
        enviar: (_mensaje: MensajeCorreo) => Promise.resolve(),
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
    await configuracionSeed.ejecutar(dataSource);
    await mediosPagoSeed.ejecutar(dataSource);
    await limpiarTodo();

    const tortas = await dataSource
      .getRepository(CategoriaProducto)
      .save({ nombre: `${PREFIJO} Tortas`, descripcion: null });
    const tartas = await dataSource
      .getRepository(CategoriaProducto)
      .save({ nombre: `${PREFIJO} Tartas`, descripcion: null });
    [porcion, entera] = await crearProducto('Torta', tortas, [
      { nombre: 'Porción', unidades: 1, precio: 3000, costo: 1000 },
      { nombre: 'Entera', unidades: 8, precio: 24000, costo: 23000 },
    ]);
    [tarta] = await crearProducto('Tarta', tartas, [
      { nombre: 'Porción', unidades: 1, precio: 2000, costo: 500 },
    ]);

    tokenAdmin = (
      await crearPersona(NombreRol.Administrador, 'Ada', CORREO_ADMIN)
    ).token;
    const ana = await crearPersona(NombreRol.Cliente, 'Ana', CORREO_ANA);
    anaId = ana.id;
    tokenAna = ana.token;
    betoId = (await crearPersona(NombreRol.Cliente, 'Beto', CORREO_BETO)).id;

    // Una ejecución de la campaña con el cupón de Ana (10% en tortas) y uno vencido de Beto.
    const campana = await dataSource
      .getRepository(CampanaReactivacion)
      .findOneOrFail({ where: {} });
    const ejecucion = await dataSource.getRepository(EjecucionCampana).save({
      fechaEjecucion: new Date(Date.now() - 2 * DIA),
      umbralAplicadoDias: 60,
      campana,
    });
    ejecucionId = ejecucion.id;
    const contactos = dataSource.getRepository(ClienteCampana);
    cuponAnaId = (
      await contactos.save({
        ejecucion,
        cliente: { id: anaId },
        fechaContacto: new Date(Date.now() - 2 * DIA),
        fechaReactivacion: null,
        estado: 'Contactado',
        segmento: 'Ocasional',
        codigoCupon: CODIGO_ANA,
        porcentajeCupon: 10,
        fechaVencimientoCodigo: new Date(Date.now() + 10 * DIA),
        fechaRecordatorio: null,
        categoriaCupon: tortas,
        ventaCupon: null,
      } as Partial<ClienteCampana>)
    ).id;
    await contactos.save({
      ejecucion,
      cliente: { id: betoId },
      fechaContacto: new Date(Date.now() - 40 * DIA),
      fechaReactivacion: null,
      estado: 'NoRespondio',
      segmento: 'SinCompras',
      codigoCupon: CODIGO_VENCIDO,
      porcentajeCupon: 10,
      fechaVencimientoCodigo: new Date(Date.now() - DIA),
      fechaRecordatorio: null,
      categoriaCupon: null,
      ventaCupon: null,
    } as Partial<ClienteCampana>);
  }, 90_000);

  afterAll(async () => {
    await limpiarTodo();
    await app.close();
  });

  describe('en el mostrador', () => {
    it('descuenta solo en su categoría, sin bajar del costo, y la venta queda a nombre de su dueña', async () => {
      const { body } = await calcular({
        items: venta(),
        codigoCupon: ` ${CODIGO_ANA.toLowerCase()} `,
      }).expect(200);
      // Porciones: 10% de 3.000 × 2 = 600. Entera: el 10% (2.400) se recorta al margen (1.000).
      // Tarta: es de otra categoría.
      expect(body.subtotal).toBe(32000);
      expect(body.cupon).toEqual({
        codigo: CODIGO_ANA,
        porcentaje: 10,
        vale: `${PREFIJO} Tortas`.toLowerCase(),
        monto: 1600,
      });
      expect(body.montoDescuento).toBe(0);
      expect(body.total).toBe(30400);
      expect(body.cliente).toEqual({ id: anaId, nombre: `Ana ${APELLIDO}` });
    });

    it('explica junto al código por qué no se puede usar', async () => {
      const casos: [Record<string, unknown>, RegExp][] = [
        [{ codigoCupon: 'NOEXISTE' }, /No encontramos ese cupón/],
        [{ codigoCupon: CODIGO_VENCIDO }, /Este cupón venció el/],
        [
          { codigoCupon: CODIGO_ANA, clienteId: betoId },
          /Este cupón es de Ana/,
        ],
        [
          {
            codigoCupon: CODIGO_ANA,
            porcentajeDescuento: 5,
            motivoDescuento: 'Cliente frecuente',
          },
          /no se suma al descuento del mostrador/,
        ],
      ];
      for (const [datos, mensaje] of casos) {
        const { body } = await calcular({ items: venta(), ...datos }).expect(
          422,
        );
        expect(body.errores.codigoCupon[0]).toMatch(mensaje);
      }
      const { body } = await calcular({
        items: [{ modalidadId: tarta.id, cantidad: 1 }],
        codigoCupon: CODIGO_ANA,
      }).expect(422);
      expect(body.errores.codigoCupon[0]).toMatch(
        /vale para .*tortas: agregá algún producto de esa categoría/,
      );
    });

    let ventaId: string;
    let numeroVenta: number;

    it('al registrar la venta, el cupón queda usado y la clienta, reactivada', async () => {
      const { body } = await registrar({
        items: venta(),
        codigoCupon: CODIGO_ANA,
        totalInformado: 30400,
        cobro: { medioPago: 'Transferencia' },
      }).expect(201);
      ventaId = body.id;
      numeroVenta = body.numeroVenta;
      expect(body.total).toBe(30400);
      expect(body.montoDescuento).toBe(0);
      expect(body.cupon).toMatchObject({ codigo: CODIGO_ANA, monto: 1600 });
      const cupon = await cuponDeAna();
      expect(cupon.ventaCupon?.id).toBe(ventaId);
      expect(cupon.estado).toBe('Reactivado');
      const [fila] = await dataSource.query(
        `SELECT "montoDescuentoCupon" FROM "venta" WHERE "id" = $1`,
        [ventaId],
      );
      expect(Number(fila.montoDescuentoCupon)).toBe(1600);
    });

    it('no se puede usar dos veces', async () => {
      const { body } = await calcular({
        items: venta(),
        codigoCupon: CODIGO_ANA,
      }).expect(422);
      expect(body.errores.codigoCupon[0]).toBe(
        `Este cupón ya se usó en la venta N° ${numeroVenta}.`,
      );
    });

    it('si se anula la venta, el cupón vuelve a estar disponible', async () => {
      await http()
        .post(`/api/punto-venta/ventas/${ventaId}/anular`)
        .set(como(tokenAdmin))
        .expect(200);
      expect((await cuponDeAna()).ventaCupon).toBeNull();
      await calcular({ items: venta(), codigoCupon: CODIGO_ANA }).expect(200);
    });
  });

  describe('en la tienda online', () => {
    it('la clienta ve su cupón y cuánto le descuenta en el carrito', async () => {
      await http()
        .post('/api/carrito/items')
        .set(como(tokenAna))
        .send({ modalidadId: porcion.id, cantidad: 2 })
        .expect(200);
      const { body } = await http()
        .get('/api/compras/cupon')
        .set(como(tokenAna))
        .expect(200);
      expect(body.cupon).toMatchObject({ codigo: CODIGO_ANA, porcentaje: 10 });
      expect(body.cupon.descripcion).toMatch(
        /^10% de descuento en .*tortas, hasta el /,
      );
      expect(body).toMatchObject({
        total: 6000,
        montoDescuento: 600,
        totalConCupon: 5400,
        aviso: null,
      });
    });

    it('al pagar con el cupón, cada producto se cobra con su descuento y el cupón queda tomado', async () => {
      const { body } = await http()
        .post('/api/compras')
        .set(como(tokenAna))
        .send({ ...(await primerRetiro()), usarCupon: true })
        .expect(200);
      const cobro = cobros.at(-1)!;
      expect(cobro.items).toEqual([
        expect.objectContaining({ cantidad: 2, precioUnitario: 2700 }),
      ]);
      const [fila] = await dataSource.query(
        `SELECT "montoTotal", "montoDescuentoCupon" FROM "venta" WHERE "id" = $1`,
        [body.ventaId],
      );
      expect(Number(fila.montoTotal)).toBe(5400);
      expect(Number(fila.montoDescuentoCupon)).toBe(600);
      expect((await cuponDeAna()).ventaCupon?.id).toBe(body.ventaId);

      // Mientras espera el pago, no se puede usar en el mostrador.
      const { body: error } = await calcular({
        items: venta(),
        codigoCupon: CODIGO_ANA,
      }).expect(422);
      expect(error.errores.codigoCupon[0]).toMatch(
        /espera la confirmación del pago/,
      );
    });

    it('si reintenta sin el cupón, paga el precio completo y el cupón queda libre', async () => {
      const { body } = await http()
        .post('/api/compras')
        .set(como(tokenAna))
        .send({ ...(await primerRetiro()), usarCupon: false })
        .expect(200);
      expect(cobros.at(-1)!.items).toEqual([
        expect.objectContaining({ cantidad: 2, precioUnitario: 3000 }),
      ]);
      const [fila] = await dataSource.query(
        `SELECT "montoTotal", "montoDescuentoCupon" FROM "venta" WHERE "id" = $1`,
        [body.ventaId],
      );
      expect(Number(fila.montoTotal)).toBe(6000);
      expect(fila.montoDescuentoCupon).toBeNull();
      expect((await cuponDeAna()).ventaCupon).toBeNull();
    });

    it('sin cupón disponible, avisa junto a la opción', async () => {
      await dataSource.getRepository(ClienteCampana).update(cuponAnaId, {
        fechaVencimientoCodigo: new Date(Date.now() - 1000),
      });
      const { body: cupon } = await http()
        .get('/api/compras/cupon')
        .set(como(tokenAna))
        .expect(200);
      expect(cupon.cupon).toBeNull();
      const { body } = await http()
        .post('/api/compras')
        .set(como(tokenAna))
        .send({ ...(await primerRetiro()), usarCupon: true })
        .expect(422);
      expect(body.errores.usarCupon[0]).toMatch(
        /Ya no tenés un cupón disponible/,
      );
    });
  });

  describe('en el reporte de efectividad', () => {
    it('mide quién usó el cupón, cuánto se vendió y descontó, y la ganancia del porcentaje', async () => {
      await dataSource.getRepository(ClienteCampana).update(cuponAnaId, {
        fechaVencimientoCodigo: new Date(Date.now() + 10 * DIA),
      });
      const { body: registrada } = await registrar({
        items: venta(),
        codigoCupon: CODIGO_ANA,
        totalInformado: 30400,
        cobro: { medioPago: 'Efectivo', montoRecibido: 30400 },
      }).expect(201);

      const hoy = new Date().toISOString().slice(0, 10);
      const hace5 = new Date(Date.now() - 5 * DIA).toISOString().slice(0, 10);
      const { body } = await http()
        .get('/api/reportes/campana-reactivacion')
        .query({ desde: hace5, hasta: hoy, ejecucionId })
        .set(como(tokenAdmin))
        .expect(200);
      expect(body.resumen).toMatchObject({
        contactados: 2,
        usaronCupon: 1,
        ventasConCupon: 30400,
        descuentoOtorgado: 1600,
      });
      const ana = body.contactos.find((c: { cliente: string }) =>
        c.cliente.startsWith('Ana'),
      );
      expect(ana).toMatchObject({
        segmentoEtiqueta: 'Ocasional',
        cupon: {
          codigo: CODIGO_ANA,
          porcentaje: 10,
          numeroVenta: registrada.numeroVenta,
          descuento: 1600,
        },
      });
      const ocasional = body.cupones.find(
        (g: { segmento: string }) => g.segmento === 'Ocasional',
      );
      // Costo: 2 porciones (1.000) + entera (23.000) + tarta (500) = 25.500.
      expect(ocasional.porcentajes).toEqual([
        expect.objectContaining({
          porcentaje: 10,
          contactados: 1,
          usaronCupon: 1,
          ventasConCupon: 30400,
          costoVendido: 25500,
          ganancia: 4900,
          gananciaPorContactado: 4900,
        }),
      ]);
      expect(ocasional.recomendacion).toBeNull();
    });
  });
});
