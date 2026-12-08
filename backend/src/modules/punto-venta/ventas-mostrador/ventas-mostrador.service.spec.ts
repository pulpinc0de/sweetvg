import type { DataSource } from 'typeorm';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import type { ClientesService } from '../../clientes/clientes.service';
import type { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import type { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { CuponesService } from '../../reportes-automatizaciones/automatizaciones/campana-reactivacion/cupones.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import type { PagosService } from '../pagos/pagos.service';
import type { VentasService } from '../ventas/ventas.service';
import type { DatosVentaDto } from './dto/datos-venta.dto';
import type { RegistrarVentaDto } from './dto/registrar-venta.dto';
import { VentasMostradorService } from './ventas-mostrador.service';

const AHORA = new Date('2026-11-20T10:00:00-03:00');
const admin = { id: 'u1', rol: 'Administrador' } as UsuarioAutenticado;
const empleada = { id: 'u2', rol: 'Empleado' } as UsuarioAutenticado;

const categoria = { id: 'cat', nombre: 'Tortas' };
const torta = {
  id: 'torta',
  nombre: 'Torta',
  unidadBase: 'porción',
  tipoProducto: 'Elaborado',
  categoria,
  componentes: [],
};
const caja = {
  id: 'caja',
  nombre: 'Caja dulce',
  unidadBase: 'unidad',
  tipoProducto: 'Compuesto',
  categoria,
  componentes: [{ componente: { id: 'torta' } }],
};
const entera = {
  id: 'entera',
  nombre: 'Entera',
  precioVenta: 1000,
  unidadesBase: 8,
  producto: torta,
};
const cajaUnidad = {
  id: 'unidad',
  nombre: 'Unidad',
  precioVenta: 500,
  unidadesBase: 1,
  producto: caja,
};

const cliente = {
  id: 'c1',
  estado: 'Activo',
  persona: { nombre: 'María', apellido: 'Pérez' },
};
const cupon = { id: 'cu1', clienteId: 'c1', cliente: 'María Pérez' };

const ventaGuardada = (datos: object = {}) => ({
  id: 'v1',
  numeroVenta: 7,
  fechaHora: AHORA,
  estado: 'Activa',
  canalOrigen: 'Presencial',
  fechaHoraRetiro: null,
  fechaHoraRetiroEfectivo: null,
  cliente: null,
  empleado: null,
  detalles: [
    {
      cantidad: 1,
      precioUnitario: 1000,
      modalidad: entera,
      producto: torta,
    },
  ],
  porcentajeDescuento: null,
  montoDescuentoCupon: null,
  motivoDescuento: null,
  operadorDescuento: null,
  montoTotal: 1000,
  pago: null,
  ...datos,
});

const items = [{ modalidadId: 'entera', cantidad: 1 }];

describe('VentasMostradorService', () => {
  let productos: Record<string, jest.Mock>;
  let stock: Record<string, jest.Mock>;
  let ventas: Record<string, jest.Mock>;
  let pagos: Record<string, jest.Mock>;
  let clientes: Record<string, jest.Mock>;
  let pedidos: Record<string, jest.Mock>;
  let configuracion: Record<string, jest.Mock>;
  let usuarios: Record<string, jest.Mock>;
  let cupones: Record<string, jest.Mock>;
  let servicio: VentasMostradorService;

  const doble = (valor: unknown) => jest.fn().mockResolvedValue(valor);

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    productos = {
      listarActivosDeVidriera: doble([]),
      buscarPresentacionesVendibles: doble([entera, cajaUnidad]),
    };
    stock = {
      unidadesDisponibles: doble(new Map()),
      verificar: doble([]),
      descontar: doble([]),
      reponer: doble(undefined),
    };
    ventas = {
      registrarMostrador: doble({ id: 'v1' }),
      detalleMostrador: doble(ventaGuardada()),
      buscarMostrador: doble({ filas: [], total: 0 }),
      marcarRetirada: doble(undefined),
      bloquearMostrador: doble(ventaGuardada()),
      marcarAnulada: doble(undefined),
      ultimaCompraDelCliente: doble(null),
    };
    pagos = {
      registrarPagoDeVenta: doble({}),
      buscarCobrosDePedidos: doble({ filas: [], total: 0 }),
      bloquearDeVenta: doble(null),
    };
    clientes = {
      buscarConPersona: doble(cliente),
      registrarUltimaCompra: doble(undefined),
    };
    pedidos = { ultimaSenaDelCliente: doble(null) };
    configuracion = {
      obtener: doble({ porcentajeDescuentoMaximoEmpleado: 10 }),
    };
    usuarios = { buscarPorId: doble({ persona: { id: 'persona' } }) };
    cupones = {
      porCodigo: doble(cupon),
      exigirDescuento: doble({ total: 100 }),
      vincular: doble(undefined),
      liberar: doble(undefined),
      deLaVenta: doble(null),
    };
    servicio = new VentasMostradorService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      productos as unknown as ProductosService,
      stock as unknown as StockVidrieraService,
      ventas as unknown as VentasService,
      pagos as unknown as PagosService,
      clientes as unknown as ClientesService,
      pedidos as unknown as PedidosService,
      configuracion as unknown as ConfiguracionService,
      usuarios as unknown as UsuariosService,
      cupones as unknown as CuponesService,
    );
  });

  afterEach(() => jest.useRealTimers());

  describe('catálogo del mostrador', () => {
    it('calcula cuántas presentaciones alcanzan y no repite categorías', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        { ...torta, modalidades: [entera] },
        { ...caja, modalidades: [cajaUnidad] },
      ]);
      stock.unidadesDisponibles.mockResolvedValue(new Map([['torta', 17]]));

      const catalogo = await servicio.catalogo();

      expect(catalogo.categorias).toEqual([categoria]);
      expect(catalogo.productos[0].presentaciones[0].maximo).toBe(2);
      expect(catalogo.productos[1].unidadesDisponibles).toBe(0);
    });
  });

  describe('calcular', () => {
    it('suma las líneas repetidas y calcula el vuelto', async () => {
      const venta = await servicio.calcular(admin, {
        items: [...items, ...items],
        montoRecibido: 2500,
      });

      expect(venta).toMatchObject({
        subtotal: 2000,
        total: 2000,
        vuelto: 500,
        montoFaltante: null,
        cliente: null,
        cupon: null,
      });
      expect(venta.lineas).toEqual([
        expect.objectContaining({ cantidad: 2, subtotal: 2000 }),
      ]);
    });

    it('indica cuánto falta si lo entregado no alcanza', async () => {
      await expect(
        servicio.calcular(admin, { items, montoRecibido: 900 }),
      ).resolves.toMatchObject({ vuelto: null, montoFaltante: 100 });
      await expect(servicio.calcular(admin, { items })).resolves.toMatchObject({
        montoRecibido: null,
        vuelto: null,
      });
    });

    it('señala la línea de un producto que ya no se vende', async () => {
      await expect(
        servicio.calcular(admin, {
          items: [{ modalidadId: 'otra', cantidad: 1 }],
        }),
      ).rejects.toMatchObject({
        errores: {
          'items.0.modalidadId': [
            'Este producto ya no está disponible para la venta.',
          ],
        },
      });
    });

    it('aplica el descuento del Administrador y muestra el cliente', async () => {
      await expect(
        servicio.calcular(admin, {
          items,
          clienteId: 'c1',
          porcentajeDescuento: 50,
          motivoDescuento: 'amiga',
        }),
      ).resolves.toMatchObject({
        montoDescuento: 500,
        total: 500,
        porcentajeDescuento: 50,
        cliente: { id: 'c1', nombre: 'María Pérez' },
      });
    });

    it('el Empleado descuenta hasta el tope', async () => {
      const datos = { items, motivoDescuento: 'frecuente' };

      await expect(
        servicio.calcular(empleada, { ...datos, porcentajeDescuento: 10 }),
      ).resolves.toMatchObject({ total: 900 });
      await expect(
        servicio.calcular(empleada, { ...datos, porcentajeDescuento: 11 }),
      ).rejects.toMatchObject({
        mensaje: 'Podés aplicar un descuento de hasta 10%.',
      });

      configuracion.obtener.mockResolvedValue({
        porcentajeDescuentoMaximoEmpleado: 0,
      });
      await expect(
        servicio.calcular(empleada, { ...datos, porcentajeDescuento: 5 }),
      ).rejects.toMatchObject({ campo: 'porcentajeDescuento' });
    });

    it('usa el cupón y deja la venta a nombre de su dueña', async () => {
      await expect(
        servicio.calcular(admin, { items, codigoCupon: ' ABC12345 ' }),
      ).resolves.toMatchObject({
        total: 900,
        cliente: { id: 'c1' },
        cupon: expect.anything(),
      });
      expect(cupones.porCodigo).toHaveBeenCalledWith('ABC12345');
    });

    it.each([
      ['junto con un descuento', { porcentajeDescuento: 5 }, 'no se suma'],
      ['de otra persona', { clienteId: 'c2' }, 'Este cupón es de'],
    ])('rechaza el cupón %s', async (_caso, extra, mensaje) => {
      await expect(
        servicio.calcular(admin, {
          items,
          codigoCupon: 'ABC',
          ...extra,
        } as DatosVentaDto),
      ).rejects.toMatchObject({ mensaje: expect.stringContaining(mensaje) });
    });

    it.each([null, { ...cliente, estado: 'Baja' }])(
      'rechaza el cupón de un cliente que no está activo',
      async (encontrado) => {
        clientes.buscarConPersona.mockResolvedValue(encontrado);

        await expect(
          servicio.calcular(admin, {
            items,
            codigoCupon: 'ABC',
            clienteId: 'c1',
          }),
        ).rejects.toMatchObject({ campo: 'codigoCupon' });
      },
    );

    it.each([
      [null, 'No encontramos ese cliente.'],
      [{ ...cliente, estado: 'Baja' }, 'dado de baja'],
    ])('rechaza elegir al cliente %j', async (encontrado, mensaje) => {
      clientes.buscarConPersona.mockResolvedValue(encontrado);

      await expect(
        servicio.calcular(admin, { items, clienteId: 'c1' }),
      ).rejects.toMatchObject({ mensaje: expect.stringContaining(mensaje) });
    });

    it.each([
      [0, 'No queda stock de Torta.'],
      [3, 'quedan 3 (porción) y la venta necesita 8.'],
    ])('con %d disponibles marca la línea sin stock', async (hay, mensaje) => {
      stock.verificar.mockResolvedValue([
        { productoId: 'torta', disponibles: hay, necesarias: 8 },
      ]);

      await expect(
        servicio.calcular(admin, {
          items: [...items, { modalidadId: 'unidad', cantidad: 1 }],
        }),
      ).rejects.toMatchObject({
        errores: {
          'items.0.cantidad': [expect.stringContaining(mensaje)],
          'items.1.cantidad': [
            'No alcanza el stock de lo que lleva Caja dulce.',
          ],
        },
      });
    });

    it('no marca las líneas a las que no les falta nada', async () => {
      stock.verificar.mockResolvedValue([
        { productoId: 'otro', disponibles: 0, necesarias: 1 },
      ]);

      await expect(
        servicio.calcular(admin, {
          items: [...items, { modalidadId: 'unidad', cantidad: 1 }],
        }),
      ).rejects.toMatchObject({ errores: {} });
    });
  });

  describe('registrar', () => {
    const efectivo = {
      items,
      totalInformado: 1000,
      cobro: { medioPago: 'Efectivo', montoRecibido: 1500 },
    } as RegistrarVentaDto;

    it('descuenta el stock, guarda la venta y su pago', async () => {
      const comprobante = await servicio.registrar(admin, efectivo);

      expect(stock.descontar).toHaveBeenCalledWith(expect.anything(), [
        { producto: torta, unidades: 8 },
      ]);
      expect(ventas.registrarMostrador).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          clienteId: null,
          empleadoId: 'persona',
          descuento: null,
          montoDescuentoCupon: null,
        }),
      );
      expect(pagos.registrarPagoDeVenta).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ montoRecibido: 1500, comprobante: null }),
      );
      expect(clientes.registrarUltimaCompra).not.toHaveBeenCalled();
      expect(comprobante.numeroVenta).toBe(7);
    });

    it('con descuento, anota quién lo autorizó; con transferencia no hay efectivo', async () => {
      await servicio.registrar(admin, {
        items,
        clienteId: 'c1',
        porcentajeDescuento: 10,
        motivoDescuento: 'frecuente',
        totalInformado: 900,
        cobro: { medioPago: 'Transferencia', comprobante: 'OP1' },
      } as RegistrarVentaDto);

      expect(ventas.registrarMostrador).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          descuento: { porcentaje: 10, motivo: 'frecuente', operadorId: 'u1' },
        }),
      );
      expect(pagos.registrarPagoDeVenta).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ montoRecibido: null, comprobante: 'OP1' }),
      );
      expect(clientes.registrarUltimaCompra).toHaveBeenCalledWith(
        'c1',
        '2026-11-20',
        expect.anything(),
      );
    });

    it('con cupón, lo deja usado en la venta', async () => {
      await servicio.registrar(admin, {
        ...efectivo,
        codigoCupon: 'ABC',
        totalInformado: 900,
      } as RegistrarVentaDto);

      expect(cupones.vincular).toHaveBeenCalledWith(
        expect.anything(),
        'cu1',
        'v1',
        AHORA,
      );
    });

    it('no guarda nada si el total cambió', async () => {
      await expect(
        servicio.registrar(admin, { ...efectivo, totalInformado: 999 }),
      ).rejects.toMatchObject({
        mensaje: expect.stringContaining('El total de la venta cambió'),
      });
      expect(stock.descontar).not.toHaveBeenCalled();
    });

    it('no guarda la venta si al descontar falta stock', async () => {
      stock.descontar.mockResolvedValue([
        { productoId: 'torta', disponibles: 0, necesarias: 8 },
      ]);

      await expect(servicio.registrar(admin, efectivo)).rejects.toMatchObject({
        errores: { 'items.0.cantidad': ['No queda stock de Torta.'] },
      });
      expect(ventas.registrarMostrador).not.toHaveBeenCalled();
    });

    it('pide volver a ingresar si el usuario ya no existe', async () => {
      usuarios.buscarPorId.mockResolvedValue(null);

      await expect(servicio.registrar(admin, efectivo)).rejects.toMatchObject({
        mensaje: 'Tu sesión venció.',
      });
    });
  });

  describe('buscar', () => {
    it('usa la primera página y arma cada fila', async () => {
      ventas.buscarMostrador.mockResolvedValue({
        filas: [
          ventaGuardada({
            cliente,
            pago: { medioPago: { nombre: 'QR' } },
          }),
          ventaGuardada(),
        ],
        total: 2,
      });

      const pagina = await servicio.buscar({ cliente: '' });

      expect(pagina).toMatchObject({ pagina: 1, limite: 20, total: 2 });
      expect(pagina.items[0]).toMatchObject({
        cliente: 'María Pérez',
        medioPago: 'QR',
      });
      expect(pagina.items[1]).toMatchObject({
        cliente: null,
        medioPago: null,
      });
    });

    it('arma las filas de los cobros de pedidos', async () => {
      pagos.buscarCobrosDePedidos.mockResolvedValue({
        filas: [
          {
            id: 'pg1',
            fechaHora: AHORA,
            tipo: 'Sena',
            monto: 500,
            medioPago: { nombre: 'QR' },
            pedido: { id: 'pe1', numeroPedido: 3, cliente },
          },
        ],
        total: 1,
      });

      const pagina = await servicio.buscarCobrosDePedidos({
        pagina: 2,
        limite: 5,
        cliente: 'mar',
      });

      expect(pagina).toMatchObject({ pagina: 2, limite: 5 });
      expect(pagina.items[0]).toMatchObject({
        numeroPedido: 3,
        cliente: 'María Pérez',
        conceptoEtiqueta: 'Seña',
      });
      await expect(servicio.buscarCobrosDePedidos({})).resolves.toMatchObject({
        pagina: 1,
        limite: 20,
      });
    });

    it.each(['buscar', 'buscarCobrosDePedidos'] as const)(
      '%s rechaza un rango de fechas al revés',
      async (metodo) => {
        await expect(
          servicio[metodo]({ desde: '2026-11-02', hasta: '2026-11-01' }),
        ).rejects.toMatchObject({ campo: 'hasta' });
      },
    );
  });

  describe('comprobante', () => {
    it('avisa si la venta no existe', async () => {
      ventas.detalleMostrador.mockResolvedValue(null);

      await expect(servicio.detalle('x')).rejects.toMatchObject({
        mensaje: 'No encontramos esa venta.',
      });
    });

    it('muestra cliente, vendedora, descuento y vuelto', async () => {
      ventas.detalleMostrador.mockResolvedValue(
        ventaGuardada({
          cliente,
          empleado: { persona: { nombre: 'Ana', apellido: 'Ruiz' } },
          operadorDescuento: { persona: { nombre: 'Vanesa', apellido: 'G' } },
          porcentajeDescuento: 10,
          montoTotal: 900,
          pago: {
            medioPago: { nombre: 'Efectivo' },
            monto: 900,
            montoRecibido: 1000,
            comprobante: null,
          },
        }),
      );

      await expect(servicio.detalle('v1')).resolves.toMatchObject({
        atendidoPor: 'Ana Ruiz',
        autorizoDescuento: 'Vanesa G',
        montoDescuento: 100,
        pago: { vuelto: 100 },
        anulable: true,
        motivoNoAnulable: null,
        retirable: false,
      });
    });

    it('el cupón no se informa como descuento del mostrador', async () => {
      ventas.detalleMostrador.mockResolvedValue(
        ventaGuardada({
          montoTotal: 900,
          montoDescuentoCupon: 100,
          pago: {
            medioPago: { nombre: 'QR' },
            monto: 900,
            montoRecibido: null,
          },
        }),
      );

      await expect(servicio.detalle('v1')).resolves.toMatchObject({
        montoDescuento: 0,
        pago: { vuelto: 0 },
      });
    });

    it.each([
      [{ canalOrigen: 'Online', estado: 'PagadoPendienteDeRetiro' }, 'online'],
      [{ estado: 'Anulada' }, 'ya está anulada'],
      [
        { pago: { medioPago: {}, montoRecibido: null, cierreCaja: {} } },
        'cierre de caja',
      ],
    ])('explica por qué no se puede anular %j', async (datos, motivo) => {
      ventas.detalleMostrador.mockResolvedValue(ventaGuardada(datos));

      const comprobante = await servicio.detalle('v1');

      expect(comprobante.anulable).toBe(false);
      expect(comprobante.motivoNoAnulable).toContain(motivo);
    });

    it('marca una compra como retirada y devuelve su comprobante', async () => {
      await servicio.marcarRetirada('v1');

      expect(ventas.marcarRetirada).toHaveBeenCalledWith('v1');
    });
  });

  describe('anular', () => {
    it('devuelve el stock y libera el cupón', async () => {
      await servicio.anular('v1');

      expect(ventas.marcarAnulada).toHaveBeenCalled();
      expect(cupones.liberar).toHaveBeenCalled();
      expect(stock.reponer).toHaveBeenCalledWith(expect.anything(), [
        { producto: torta, unidades: 8 },
      ]);
      expect(clientes.registrarUltimaCompra).not.toHaveBeenCalled();
    });

    it.each([
      [[null, null], null],
      [
        [
          new Date('2026-11-01T12:00:00-03:00'),
          new Date('2026-11-10T12:00:00-03:00'),
        ],
        '2026-11-10',
      ],
    ])(
      'recalcula la última compra del cliente (%j)',
      async (fechas, ultima) => {
        ventas.bloquearMostrador.mockResolvedValue(ventaGuardada({ cliente }));
        ventas.ultimaCompraDelCliente.mockResolvedValue(fechas[0]);
        pedidos.ultimaSenaDelCliente.mockResolvedValue(fechas[1]);

        await servicio.anular('v1');

        expect(clientes.registrarUltimaCompra).toHaveBeenCalledWith(
          'c1',
          ultima,
          expect.anything(),
        );
      },
    );

    it.each([
      [null, null, 'No encontramos esa venta.'],
      [{ estado: 'Anulada' }, null, 'Esta venta ya está anulada.'],
      [{ estado: 'Activa' }, { cierreCaja: {} }, 'cierre de caja'],
    ])('no anula %j', async (venta, pago, mensaje) => {
      ventas.bloquearMostrador.mockResolvedValue(venta);
      pagos.bloquearDeVenta.mockResolvedValue(pago);

      await expect(servicio.anular('v1')).rejects.toMatchObject({
        mensaje: expect.stringContaining(mensaje),
      });
      expect(ventas.marcarAnulada).not.toHaveBeenCalled();
    });
  });
});
