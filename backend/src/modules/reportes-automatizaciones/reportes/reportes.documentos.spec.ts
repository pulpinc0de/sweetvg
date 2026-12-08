import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import type { ExcelService } from '../../../integraciones/excel/excel.service';
import type { PdfService } from '../../../integraciones/pdf/pdf.service';
import type { ClientesService } from '../../clientes/clientes.service';
import type { InsumosService } from '../../inventario-catalogo/insumos/insumos.service';
import type { LotesService } from '../../inventario-catalogo/insumos/lotes.service';
import type { PreciosService } from '../../inventario-catalogo/precios/precios.service';
import type { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import type { ProveedoresService } from '../../inventario-catalogo/proveedores/proveedores.service';
import type { SolicitudesCotizacionService } from '../../inventario-catalogo/proveedores/solicitudes-cotizacion.service';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { VentasService } from '../../punto-venta/ventas/ventas.service';
import type { CampanaReactivacionService } from '../automatizaciones/campana-reactivacion/campana-reactivacion.service';
import type { ConfiguracionService } from '../configuracion/configuracion.service';
import { ConsultarReporteCapacidadDto } from './dto/consultar-reporte-capacidad.dto';
import { ConsultarReporteStockDto } from './dto/consultar-reporte-stock.dto';
import {
  ReporteCampanaService,
  SIN_EJECUCIONES,
} from './reporte-campana.service';
import { ReporteCapacidadService } from './reporte-capacidad.service';
import {
  ReporteRentabilidadService,
  separar,
  SIN_COSTO,
} from './reporte-rentabilidad.service';
import {
  agruparPorProveedor,
  deSolicitud,
  ReporteStockService,
  SIN_INSUMOS,
  SIN_SOLICITUDES,
} from './reporte-stock.service';
import {
  completarPeriodo,
  dePedido,
  deVenta,
  ReporteVentasService,
} from './reporte-ventas.service';
import { ReportesController } from './reportes.controller';
import { cantidadConUnidad, plural } from './reportes.formato';

const pdf = { reporte: jest.fn() };
const excel = { generar: jest.fn() };
const comoPdf = pdf as unknown as PdfService;
const comoExcel = excel as unknown as ExcelService;

const documento = () => pdf.reporte.mock.calls.at(-1)![0];
const hojas = () => excel.generar.mock.calls.at(-1)![0];

beforeEach(() => {
  pdf.reporte.mockReset().mockResolvedValue(Buffer.from('pdf'));
  excel.generar.mockReset().mockResolvedValue(Buffer.from('xlsx'));
});

const persona = { nombre: 'Ana', apellido: 'Pérez' };
const cliente = { id: 'c1', persona };
const detalle = (modalidad: string, cantidad = 1, precioUnitario = 1000) => ({
  cantidad,
  precioUnitario,
  producto: {
    id: `p-${modalidad}`,
    nombre: `Producto ${modalidad}`,
    categoria: { id: 'cat', nombre: 'Tortas' },
  },
  modalidad: { id: modalidad, nombre: 'Unidad' },
});
const venta = (datos: object = {}) =>
  ({
    id: 'v1',
    numeroVenta: 7,
    canalOrigen: 'Presencial',
    fechaHora: new Date('2026-11-03T13:00:00Z'),
    montoTotal: 1000,
    montoDescuentoCupon: null,
    cliente,
    pago: {
      fechaHora: new Date('2026-11-04T13:00:00Z'),
      medioPago: { nombre: 'Efectivo' },
    },
    detalles: [detalle('m1')],
    ...datos,
  }) as never;
const pedido = (datos: object = {}) =>
  ({
    id: 'pe1',
    numeroPedido: 15,
    montoTotal: 5000,
    tipoPedido: 'Torta',
    fechaEntregaComprometida: new Date('2026-11-05T18:00:00Z'),
    estado: { nombre: 'Senado' },
    cliente,
    pisos: [{ pesoKg: 2 }],
    detalles: [detalle('m2', 6, 100)],
    cambios: [
      {
        estado: { nombre: 'Entregado' },
        fechaHora: new Date('2026-11-06T12:00:00Z'),
      },
      {
        estado: { nombre: 'Entregado' },
        fechaHora: new Date('2026-11-07T12:00:00Z'),
      },
      {
        estado: { nombre: 'Cancelado' },
        fechaHora: new Date('2026-11-08T12:00:00Z'),
      },
      {
        estado: { nombre: 'Cancelado' },
        fechaHora: new Date('2026-11-09T12:00:00Z'),
      },
    ],
    pagos: [
      { estado: 'Completado', monto: 2500, medioPago: { nombre: 'QR' } },
      { estado: 'Completado', monto: 500, medioPago: { nombre: 'QR' } },
      { estado: 'Rechazado', monto: 9, medioPago: { nombre: 'Otro' } },
    ],
    estimacion: {
      costoDiseno: 100,
      montoInsumosEspeciales: 50,
      montoFijoCubiertaAplicado: 200,
      horasManoObra: 2,
      valorHoraAplicado: 100,
    },
    ...datos,
  }) as never;
const sinNada = {
  cambios: undefined,
  pagos: undefined,
  detalles: undefined,
  cliente: undefined,
  estimacion: null,
};

describe('Reporte de capacidad', () => {
  const clientes = { buscarConPersona: jest.fn() };
  const pedidos = {
    contarConRetiroEntre: jest.fn(),
    listarParaReporteDeCapacidad: jest.fn(),
  };
  const configuracion = { obtener: jest.fn() };
  const servicio = new ReporteCapacidadService(
    pedidos as unknown as PedidosService,
    clientes as unknown as ClientesService,
    configuracion as unknown as ConfiguracionService,
    comoPdf,
  );

  beforeEach(() => {
    clientes.buscarConPersona.mockResolvedValue(cliente);
    pedidos.contarConRetiroEntre.mockResolvedValue(4);
    pedidos.listarParaReporteDeCapacidad.mockResolvedValue([
      pedido(),
      pedido({ id: 'pe2', pisos: [], detalles: [] }),
    ]);
    configuracion.obtener.mockResolvedValue({
      capacidadMaxSemanal: 10,
      porcentajeAlertaCapacidad: 80,
    });
  });

  it('lista la semana en curso con los estados activos', async () => {
    const reporte = await servicio.generar({});

    expect(reporte.filtros).toEqual({
      estado: 'Todos',
      cliente: 'Todos',
      incluirTerminados: false,
    });
    expect(reporte.semana.esLaActual).toBe(true);
    expect(reporte.totales).toEqual({ cantidad: 2, montoTotal: 10000 });
    expect(reporte.pedidos[1].descripcion).toBe('—');
  });

  it('filtra por estado, cliente y terminados', async () => {
    const reporte = await servicio.generar({
      semana: '2026-11-04',
      estado: 'Senado',
      clienteId: 'c1',
    });
    await servicio.generar({ incluirTerminados: true });

    expect(reporte.filtros).toMatchObject({
      estado: 'Señado',
      cliente: 'Ana Pérez',
    });
    expect(pedidos.listarParaReporteDeCapacidad.mock.calls.at(-1)![2]).toEqual(
      expect.arrayContaining(['Entregado', 'Cancelado']),
    );
  });

  it('exige un cliente que exista', async () => {
    clientes.buscarConPersona.mockResolvedValue(null);

    await expect(servicio.generar({ clienteId: 'x' })).rejects.toMatchObject({
      campo: 'clienteId',
    });
  });

  it.each([
    [10, true, '4 de 10 (40 %)', 'Sí'],
    [0, false, '', 'No'],
  ])(
    'arma el PDF (capacidad %i)',
    async (capacidad, terminados, ocupacion, texto) => {
      configuracion.obtener.mockResolvedValue({
        capacidadMaxSemanal: capacidad,
        porcentajeAlertaCapacidad: 80,
      });

      const { nombre } = await servicio.pdfDelReporte({
        semana: '2026-11-04',
        incluirTerminados: terminados,
      });

      expect(nombre).toBe('reporte-pedidos-semana-2026-11-02.pdf');
      expect(documento().indicadores[0].valor).toContain(ocupacion);
      expect(documento().filtros[3]).toContain(texto);
      expect(documento().detalle[0].subtotal.texto).toContain('2 pedidos');
    },
  );

  it('convierte el texto de "incluir terminados"', async () => {
    const dto = plainToInstance(ConsultarReporteCapacidadDto, {
      incluirTerminados: 'true',
    });

    expect(dto.incluirTerminados).toBe(true);
    expect(
      plainToInstance(ConsultarReporteCapacidadDto, {
        incluirTerminados: true,
      }).incluirTerminados,
    ).toBe(true);
    await expect(validate(dto)).resolves.toHaveLength(0);
  });
});

describe('Reporte de ventas', () => {
  const ventas = { paraReporte: jest.fn() };
  const pedidos = { entregadosEntre: jest.fn() };
  const productos = { buscarCategoria: jest.fn() };
  const clientes = { buscarConPersona: jest.fn() };
  const servicio = new ReporteVentasService(
    ventas as unknown as VentasService,
    pedidos as unknown as PedidosService,
    productos as unknown as ProductosService,
    clientes as unknown as ClientesService,
    comoPdf,
    comoExcel,
  );
  const periodo = { desde: '2026-11-01', hasta: '2026-11-30' };

  beforeEach(() => {
    ventas.paraReporte.mockResolvedValue([venta()]);
    pedidos.entregadosEntre.mockResolvedValue([pedido()]);
    productos.buscarCategoria.mockResolvedValue({ nombre: 'Tortas' });
    clientes.buscarConPersona.mockResolvedValue(cliente);
  });

  it('describe los filtros elegidos', async () => {
    const reporte = await servicio.generar({
      ...periodo,
      canal: 'Mostrador',
      categoriaId: 'cat',
      clienteId: 'c1',
    });

    expect(reporte.filtros).toMatchObject({
      canal: expect.any(String),
      categoria: 'Tortas',
      cliente: 'Ana Pérez',
    });
  });

  it.each([
    [{ categoriaId: 'x' }, productos.buscarCategoria, 'categoriaId'],
    [{ clienteId: 'x' }, clientes.buscarConPersona, 'clienteId'],
  ])('exige que exista %j', async (filtro, doble, campo) => {
    doble.mockResolvedValue(null);

    await expect(servicio.generar(filtro)).rejects.toMatchObject({ campo });
  });

  it('arma el PDF y el Excel con su detalle', async () => {
    const enPdf = await servicio.pdfDelReporte(periodo);
    const enExcel = await servicio.excelDelReporte(periodo);

    expect(enPdf.nombre).toBe('reporte-ventas-2026-11-01-a-2026-11-30.pdf');
    expect(enExcel.nombre).toBe('reporte-ventas-2026-11-01-a-2026-11-30.xlsx');
    expect(documento().secciones[0].filas).toHaveLength(3);
    expect(documento().detalle[0].subgrupos[0].filas[0].columnas[0]).toContain(
      'N°',
    );
    expect(hojas()[1].filas).toHaveLength(2);
    expect(hojas()[0].filas[0]).toEqual([
      'Período',
      '01/11/2026 al 30/11/2026',
      '',
    ]);
  });

  it('desempata los más vendidos por nombre y reparte un total en cero', async () => {
    ventas.paraReporte.mockResolvedValue([
      venta({
        montoTotal: 0,
        detalles: [detalle('m9', 1, 0), detalle('m8', 1, 0)],
      }),
      venta({ fechaHora: new Date('2026-12-20T12:00:00Z') }),
    ]);
    pedidos.entregadosEntre.mockResolvedValue([]);

    const reporte = await servicio.generar(periodo);

    expect(reporte.masVendidosPorUnidades.map((p) => p.descripcion)).toEqual([
      'Producto m1 — Unidad',
      'Producto m8 — Unidad',
      'Producto m9 — Unidad',
    ]);
  });

  it('completa el mes en curso y limita el período', () => {
    expect(completarPeriodo({}, '2026-02-10')).toMatchObject({
      desde: '2026-02-01',
      hasta: '2026-02-28',
    });
    expect(() =>
      completarPeriodo({ desde: '2026-02-02', hasta: '2026-02-01' }),
    ).toThrow();
    expect(() =>
      completarPeriodo({ desde: '2025-01-01', hasta: '2026-02-01' }),
    ).toThrow();
  });

  it('arma transacciones aunque falten datos', () => {
    const suelta = deVenta(
      venta({
        cliente: null,
        pago: null,
        detalles: undefined,
        canalOrigen: 'Online',
      }),
    );
    const entregado = dePedido(pedido());
    const vacio = dePedido(pedido({ ...sinNada, montoTotal: 0 }));

    expect(suelta).toMatchObject({ medioPago: '—', renglones: [] });
    expect(entregado).toMatchObject({ fecha: '2026-11-07', medioPago: 'QR' });
    expect(entregado.renglones.at(-1)).toMatchObject({ monto: 4400 });
    expect(vacio).toMatchObject({
      fecha: '2026-11-05',
      medioPago: '—',
      clienteId: null,
      renglones: [],
    });
  });
});

describe('Reporte de rentabilidad', () => {
  const ventas = { paraReporte: jest.fn() };
  const pedidos = {
    entregadosEntre: jest.fn(),
    canceladosEntre: jest.fn(),
  };
  const productos = {
    buscarParaGestion: jest.fn(),
    buscarCategoria: jest.fn(),
  };
  const precios = { historialDePresentaciones: jest.fn() };
  const servicio = new ReporteRentabilidadService(
    ventas as unknown as VentasService,
    pedidos as unknown as PedidosService,
    productos as unknown as ProductosService,
    precios as unknown as PreciosService,
    comoPdf,
    comoExcel,
    {} as never,
    { costoDeInsumosDeTortas: () => Promise.resolve(new Map()) } as never,
  );
  const periodo = { desde: '2026-11-01', hasta: '2026-11-30' };
  const tramo = (costoTotal: number, desde: string, hasta: string | null) => ({
    costoTotal,
    fechaDesde: new Date(desde),
    fechaHasta: hasta ? new Date(hasta) : null,
  });

  beforeEach(() => {
    ventas.paraReporte.mockResolvedValue([
      venta({ detalles: [detalle('m1'), detalle('sin-costo')] }),
      venta({ canalOrigen: 'Online' }),
    ]);
    pedidos.entregadosEntre.mockResolvedValue([
      pedido(),
      pedido({ estimacion: null }),
    ]);
    pedidos.canceladosEntre.mockResolvedValue([
      pedido(),
      pedido({ ...sinNada }),
    ]);
    productos.buscarParaGestion.mockResolvedValue({
      filas: [{ id: 'p-m1', nombre: 'Producto m1', categoria: { id: 'cat' } }],
    });
    productos.buscarCategoria.mockResolvedValue({ nombre: 'Tortas' });
    precios.historialDePresentaciones.mockResolvedValue(
      new Map([
        [
          'm1',
          [
            tramo(100, '2026-01-01', '2026-11-10'),
            tramo(150, '2026-11-10', null),
          ],
        ],
        ['m2', [tramo(50, '2026-01-01', null)]],
      ]),
    );
  });

  it('suma productos, tortas y señas retenidas', async () => {
    const reporte = await servicio.generar(periodo);

    expect(reporte.hayVentas).toBe(true);
    expect(reporte.tortas?.leyenda).toBeDefined();
    expect(reporte.senasRetenidas).toMatchObject({ total: 3000 });
    expect(reporte.senasRetenidas?.pedidos).toHaveLength(1);
  });

  it.each([
    [{ categoriaId: 'cat' }, 'categoria', 'Tortas'],
    [{ productoId: 'p-m1' }, 'producto', 'Producto m1'],
    [{ canal: 'Mostrador' as const }, 'canal', expect.any(String)],
  ])('filtrando por %j no mezcla tortas', async (filtro, campo, valor) => {
    const reporte = await servicio.generar({ ...periodo, ...filtro });

    expect(reporte.tortas).toBeNull();
    expect(reporte.senasRetenidas).toBeNull();
    expect(reporte.filtros).toMatchObject({ [campo]: valor });
  });

  it('sin nada vendido lo dice', async () => {
    ventas.paraReporte.mockResolvedValue([]);
    pedidos.entregadosEntre.mockResolvedValue([]);

    await expect(servicio.generar(periodo)).resolves.toMatchObject({
      hayVentas: false,
      tortas: null,
    });
  });

  it.each([
    [{ categoriaId: 'x' }, 'categoriaId'],
    [{ productoId: 'x' }, 'productoId'],
  ])('exige que exista %j', async (filtro, campo) => {
    productos.buscarCategoria.mockResolvedValue(null);

    await expect(servicio.generar(filtro)).rejects.toMatchObject({ campo });
  });

  it('arma el PDF y el Excel completos', async () => {
    await servicio.pdfDelReporte(periodo);
    await servicio.excelDelReporte(periodo);

    expect(documento().secciones).toHaveLength(3);
    expect(documento().detalle[0].subgrupos.length).toBeGreaterThan(1);
    expect(JSON.stringify(documento().detalle)).toContain('cambió el costo');
    expect(JSON.stringify(hojas())).toContain(SIN_COSTO);
    expect(hojas().map((h: { nombre: string }) => h.nombre)).toEqual([
      'Por producto',
      'Por categoría',
      'Señas retenidas',
    ]);
  });

  it('en plural y sin costos también', async () => {
    precios.historialDePresentaciones.mockResolvedValue(new Map());
    ventas.paraReporte.mockResolvedValue([
      venta({ detalles: [detalle('m1'), detalle('m3')] }),
    ]);
    pedidos.entregadosEntre.mockResolvedValue([
      pedido({ detalles: undefined, estimacion: null }),
    ]);

    await servicio.pdfDelReporte(periodo);

    expect(documento().indicadores[1].valor).toBe(SIN_COSTO);
    expect(documento().indicadores[3].valor).toBe('—');
    expect(documento().secciones[0].filas[0].etiqueta).toContain('productos');
    expect(documento().secciones[1].filas[0].etiqueta).toContain('1 torta ·');
  });

  it('sin tortas ni señas, el PDF y el Excel solo llevan productos', async () => {
    const soloMostrador = { ...periodo, canal: 'Mostrador' as const };
    ventas.paraReporte.mockResolvedValue([venta()]);

    await servicio.pdfDelReporte(soloMostrador);
    await servicio.excelDelReporte(soloMostrador);

    expect(documento().secciones).toHaveLength(1);
    expect(documento().secciones[0].filas[0].etiqueta).toContain('1 producto)');
    expect(hojas()).toHaveLength(2);
  });

  it('separa lo vendido aunque falten datos', () => {
    const vendido = separar(
      [venta({ detalles: undefined, pago: null, canalOrigen: 'Online' })],
      [
        pedido({ ...sinNada, montoTotal: 0 }),
        pedido({
          estimacion: { horasManoObra: 1, valorHoraAplicado: 10 },
        }),
      ],
    );

    expect(vendido.renglones).toHaveLength(1);
    expect(vendido.tortas).toEqual([
      { ingresos: 4400, costo: 10, sinInsumos: true },
    ]);
  });
});

describe('Reporte de stock e historial de cotizaciones', () => {
  const insumos = { buscar: jest.fn() };
  const lotes = { stockPorInsumo: jest.fn() };
  const proveedores = { buscar: jest.fn(), buscarPorId: jest.fn() };
  const cotizaciones = {
    listar: jest.fn(),
    hayAlguna: jest.fn(),
    buscarCompleta: jest.fn(),
  };
  const almacenamiento = { urlFirmada: jest.fn() };
  const servicio = new ReporteStockService(
    insumos as unknown as InsumosService,
    lotes as unknown as LotesService,
    proveedores as unknown as ProveedoresService,
    cotizaciones as unknown as SolicitudesCotizacionService,
    almacenamiento as unknown as AlmacenamientoService,
    comoPdf,
    comoExcel,
  );
  const insumo = (
    id: string,
    minimo: number | null,
    suyos: { id: string; nombre: string }[] = [],
  ) => ({
    id,
    nombre: id,
    unidadMedida: { sigla: 'kg' },
    stockMinimo: minimo,
    stockMaximo: minimo === null ? null : minimo * 2,
    proveedores: suyos,
  });
  const molino = { id: 'p1', nombre: 'Molino' };
  const solicitud = (datos: object = {}) => ({
    id: 's1',
    numeroSdc: 3,
    fechaEnvio: new Date('2026-11-05T12:00:00Z'),
    proveedor: { nombre: 'Molino', contacto: null, telefono: '1' },
    emailDestino: 'a@x.test',
    estado: 'ErrorEnvio',
    rutaPdf: 'ruta.pdf',
    detalles: [
      {
        cantidadSolicitada: 2,
        insumo: { nombre: 'Harina', unidadMedida: { sigla: 'kg' } },
      },
    ],
    ...datos,
  });

  beforeEach(() => {
    insumos.buscar.mockResolvedValue({
      filas: [
        insumo('Harina', 5, [molino, { id: 'p2', nombre: 'Abasto' }]),
        insumo('Azúcar', 5),
        insumo('Sal', null),
        insumo('Cacao', 5, [molino]),
      ],
    });
    lotes.stockPorInsumo.mockResolvedValue(
      new Map([
        ['Harina', 10],
        ['Cacao', 1],
        ['Sal', 3],
      ]),
    );
    proveedores.buscar.mockResolvedValue({
      filas: [{ ...molino, activo: true, email: 'x' }],
    });
    proveedores.buscarPorId.mockResolvedValue(molino);
    cotizaciones.listar.mockResolvedValue([solicitud()]);
    cotizaciones.hayAlguna.mockResolvedValue(false);
    cotizaciones.buscarCompleta.mockResolvedValue(solicitud());
    almacenamiento.urlFirmada.mockResolvedValue('https://firmada');
  });

  it('ofrece los proveedores', async () => {
    await expect(servicio.opcionesDeProveedor()).resolves.toEqual([
      { ...molino, activo: true },
    ]);
  });

  it('muestra primero lo agotado y cuenta por estado', async () => {
    const reporte = await servicio.stock({});

    expect(reporte.insumos[0].nombre).toBe('Azúcar');
    expect(reporte.resumen).toMatchObject({
      total: 4,
      agotado: 1,
      critico: 1,
      normal: 2,
    });
    expect(reporte.insumos.find((i) => i.id === 'Harina')?.proveedor).toBe(
      'Abasto, Molino',
    );
  });

  it('filtra por proveedor y estado', async () => {
    const reporte = await servicio.stock({
      proveedorId: 'p1',
      estado: 'Normal',
    });

    expect(reporte.insumos.map((i) => i.id)).toEqual(['Harina']);
    expect(reporte.filtros).toEqual({ estado: 'Normal', proveedor: 'Molino' });
  });

  it('exige un proveedor que exista', async () => {
    proveedores.buscarPorId.mockResolvedValue(null);

    await expect(servicio.stock({ proveedorId: 'x' })).rejects.toMatchObject({
      campo: 'proveedorId',
    });
  });

  it('arma el PDF y el Excel del stock', async () => {
    await servicio.pdfDelStock({});
    await servicio.excelDelStock({});

    expect(documento().detalle.at(-1).titulo).toBe('Sin proveedor principal');
    expect(documento().sinDatos).toBe(SIN_INSUMOS);
    expect(JSON.stringify(documento().detalle)).toContain('—');
    expect(hojas()[0].filas).toHaveLength(4);
    expect(hojas()[0].filas.flat()).toContain('Sin proveedor principal');
  });

  it('sin insumos registrados lo dice', async () => {
    insumos.buscar.mockResolvedValue({ filas: [] });
    lotes.stockPorInsumo.mockResolvedValue(new Map());

    await servicio.pdfDelStock({});

    expect(documento().sinDatos).toBe('No hay insumos registrados.');
  });

  it.each([
    [{}, 'Período: todas las fechas'],
    [{ desde: '2026-11-01' }, 'Período: desde el 01/11/2026'],
    [{ hasta: '2026-11-30' }, 'Período: hasta el 30/11/2026'],
    [
      { desde: '2026-11-01', hasta: '2026-11-30', estado: 'Enviada' as const },
      'Período: 01/11/2026 al 30/11/2026',
    ],
  ])('el historial filtrado por %j', async (filtros, linea) => {
    await servicio.pdfDelHistorial({ ...filtros, proveedorId: 'p1' });

    expect(documento().filtros[0]).toBe(linea);
    expect(documento().indicadores[1].valor).toBe('1');
    expect(documento().sinDatos).toBe(SIN_SOLICITUDES);
  });

  it('avisa si nunca se generó una solicitud', async () => {
    cotizaciones.listar.mockResolvedValue([]);

    await servicio.pdfDelHistorial({});

    expect(documento().sinDatos).toBe(
      'Sin solicitudes de cotización generadas.',
    );
  });

  it('distingue un filtro sin resultados y exporta a Excel', async () => {
    cotizaciones.listar.mockResolvedValue([]);
    cotizaciones.hayAlguna.mockResolvedValue(true);
    await servicio.pdfDelHistorial({});
    expect(documento().sinDatos).toBe(SIN_SOLICITUDES);

    cotizaciones.listar.mockResolvedValue([solicitud()]);
    await servicio.excelDelHistorial({});
    expect(hojas()[0].filas[0][2]).toBe('Molino');
  });

  it('no acepta fechas al revés', async () => {
    await expect(
      servicio.historial({ desde: '2026-02-01', hasta: '2026-01-01' }),
    ).rejects.toMatchObject({ campo: 'hasta' });
  });

  it.each([
    ['ruta.pdf', 'https://firmada'],
    [null, null],
  ])('muestra el detalle (PDF %s)', async (rutaPdf, url) => {
    cotizaciones.buscarCompleta.mockResolvedValue(solicitud({ rutaPdf }));

    await expect(servicio.detalle('s1')).resolves.toMatchObject({
      urlPdf: url,
    });
  });

  it('sin enlace si el almacenamiento falla y 404 si no existe', async () => {
    almacenamiento.urlFirmada.mockRejectedValue(new Error('caída'));
    await expect(servicio.detalle('s1')).resolves.toMatchObject({
      urlPdf: null,
    });

    cotizaciones.buscarCompleta.mockResolvedValue(null);
    await expect(servicio.detalle('s1')).rejects.toMatchObject({
      mensaje: expect.stringContaining('No encontramos'),
    });
  });

  it('agrupa por proveedor y muestra un estado desconocido tal cual', () => {
    expect(
      agruparPorProveedor([null, 'B', 'A', null], (p) => p).map(([k]) => k),
    ).toEqual(['A', 'B', 'Sin proveedor principal']);
    expect(
      deSolicitud(solicitud({ estado: 'Raro' }) as never).estadoEtiqueta,
    ).toBe('Raro');
    expect(plural(1, 'a', 'b')).toBe('1 a');
    expect(cantidadConUnidad(1.5, 'kg')).toBe('1,5 kg');
  });

  it('valida los filtros', async () => {
    const errores = await validate(
      plainToInstance(ConsultarReporteStockDto, { estado: 'x' }),
    );

    expect(errores.map((e) => e.property)).toEqual(['estado']);
  });
});

describe('Efectividad de la campaña', () => {
  const campana = {
    hayEjecuciones: jest.fn(),
    ejecucionesEntre: jest.fn(),
    diasDeSeguimiento: jest.fn(),
    reglasVigentes: jest.fn(),
    contactosDe: jest.fn(),
  };
  const ventas = {
    comprasDeClientes: jest.fn(),
    comprasValidasConDetalles: jest.fn(),
  };
  const pedidos = { comprasDeClientes: jest.fn() };
  const precios = { historialDePresentaciones: jest.fn() };
  const servicio = new ReporteCampanaService(
    campana as unknown as CampanaReactivacionService,
    ventas as unknown as VentasService,
    pedidos as unknown as PedidosService,
    precios as unknown as PreciosService,
    comoPdf,
    comoExcel,
  );
  const periodo = { desde: '2026-11-01', hasta: '2026-11-30' };
  const fechaContacto = new Date('2026-11-02T12:00:00Z');
  const contacto = (datos: object = {}) => ({
    cliente,
    segmento: 'Ocasional',
    fechaContacto,
    fechaReactivacion: null,
    estado: 'Contactado',
    codigoCupon: 'ABCD1234',
    porcentajeCupon: 10,
    ventaCupon: null,
    ...datos,
  });
  const usado = contacto({
    estado: 'Reactivado',
    fechaReactivacion: new Date('2026-11-03T12:00:00Z'),
    ventaCupon: { id: 'v1' },
  });

  beforeEach(() => {
    campana.hayEjecuciones.mockResolvedValue(true);
    campana.ejecucionesEntre.mockResolvedValue([
      { id: 'e1', fechaEjecucion: fechaContacto, umbralAplicadoDias: 60 },
    ]);
    campana.diasDeSeguimiento.mockResolvedValue(30);
    campana.reglasVigentes.mockResolvedValue(
      new Map([
        ['Ocasional', { porcentajePrincipal: 10, porcentajePrueba: 15 }],
      ]),
    );
    campana.contactosDe.mockResolvedValue([
      usado,
      contacto({ porcentajeCupon: 15 }),
      contacto({ codigoCupon: null, porcentajeCupon: null }),
      contacto({ segmento: 'Frecuente', ventaCupon: { id: 'borrada' } }),
    ]);
    ventas.comprasDeClientes.mockResolvedValue([
      {
        clienteId: 'c1',
        fechaHora: new Date('2026-11-03T12:00:00Z'),
        monto: 900,
      },
    ]);
    pedidos.comprasDeClientes.mockResolvedValue([
      {
        clienteId: 'c1',
        fechaHora: new Date('2026-11-04T12:00:00Z'),
        monto: 100,
      },
    ]);
    ventas.comprasValidasConDetalles.mockResolvedValue([
      {
        id: 'v1',
        numeroVenta: 7,
        montoTotal: 900,
        montoDescuentoCupon: 100,
        fechaHora: new Date('2026-11-03T12:00:00Z'),
        detalles: [detalle('m1', 2), detalle('sin-costo')],
      },
    ]);
    precios.historialDePresentaciones.mockResolvedValue(
      new Map([
        [
          'm1',
          [
            {
              costoTotal: 100,
              fechaDesde: new Date('2026-01-01'),
              fechaHasta: null,
            },
          ],
        ],
      ]),
    );
  });

  it('mide cada grupo y su cupón', async () => {
    const reporte = await servicio.generar(periodo);

    expect(reporte.porSegmento.map((g) => g.segmento)).toEqual([
      'Ocasional',
      'Frecuente',
    ]);
    expect(reporte.contactos[0].cupon).toMatchObject({
      numeroVenta: 7,
      descuento: 100,
    });
    expect(reporte.contactos[2].cupon).toBeNull();
    expect(reporte.filtros.ejecucion).toBe('Todas');
  });

  it('puede mirar una sola ejecución', async () => {
    await expect(
      servicio.generar({ ...periodo, ejecucionId: 'e1' }),
    ).resolves.toMatchObject({
      filtros: { ejecucion: expect.stringContaining('02/11/2026') },
    });
    await expect(
      servicio.generar({ ...periodo, ejecucionId: 'otra' }),
    ).rejects.toMatchObject({ campo: 'ejecucionId' });
  });

  it('un reactivado sin compras registradas ni descuento no suma montos', async () => {
    campana.contactosDe.mockResolvedValue([
      contacto({
        cliente: { id: 'c2', persona },
        estado: 'Reactivado',
        ventaCupon: { id: 'v2' },
      }),
    ]);
    ventas.comprasValidasConDetalles.mockResolvedValue([
      {
        id: 'v2',
        numeroVenta: 8,
        montoTotal: 500,
        montoDescuentoCupon: null,
        fechaHora: new Date('2026-11-03T12:00:00Z'),
        detalles: [],
      },
    ]);

    const reporte = await servicio.generar(periodo);

    expect(reporte.contactos[0]).toMatchObject({
      montoReactivacion: null,
      cupon: { descuento: 0 },
    });
  });

  it('sin contactos no busca compras', async () => {
    campana.contactosDe.mockResolvedValue([]);
    ventas.comprasValidasConDetalles.mockResolvedValue([]);
    ventas.comprasDeClientes.mockClear();

    await servicio.pdfDelReporte(periodo);

    expect(ventas.comprasDeClientes).not.toHaveBeenCalled();
    expect(documento().sinDatos).toBe(SIN_EJECUCIONES);
    expect(documento().indicadores[4].valor).toBe('—');

    await servicio.excelDelReporte(periodo);
    expect(hojas()[0].filas.at(-1)[5]).toBe('');
  });

  it('arma el PDF y el Excel', async () => {
    await servicio.pdfDelReporte(periodo);
    await servicio.excelDelReporte(periodo);

    const texto = JSON.stringify(documento());
    expect(texto).toContain(', usado');
    expect(texto).toContain('principal');
    expect(texto).toContain('Recomendación');
    expect(hojas().map((h: { nombre: string }) => h.nombre)).toEqual([
      'Resumen',
      'Cupones',
      'Clientes',
    ]);
    expect(hojas()[2].filas[0]).toContain('N° 7');
    expect(hojas()[2].filas[2]).toContain('');
  });

  it('muestra la recomendación cuando hay datos suficientes', async () => {
    campana.contactosDe.mockResolvedValue(
      [10, 15].flatMap((porcentajeCupon) =>
        Array.from({ length: 10 }, () => contacto({ porcentajeCupon })),
      ),
    );
    ventas.comprasValidasConDetalles.mockResolvedValue([]);

    await servicio.pdfDelReporte(periodo);
    await servicio.excelDelReporte(periodo);

    const grupo = documento().secciones.at(-1);
    expect(grupo.filas.at(-1).valor).not.toBe('—');
    expect(hojas()[1].filas[0].at(-1)).not.toBe('');
  });

  it('sin regla del grupo no hay papel ni recomendación', async () => {
    campana.reglasVigentes.mockResolvedValue(new Map());
    campana.contactosDe.mockResolvedValue([
      contacto(),
      contacto({ porcentajeCupon: 15 }),
    ]);
    ventas.comprasValidasConDetalles.mockResolvedValue([]);

    await servicio.pdfDelReporte(periodo);
    await servicio.excelDelReporte(periodo);

    expect(documento().detalle[0].filas[0].columnas[3]).toBe('ABCD1234 (10%)');
    expect(hojas()[1].filas).toHaveLength(2);
  });
});

describe('ReportesController', () => {
  it('cada ruta pide su reporte y los archivos salen como descarga', async () => {
    const pedidos: string[] = [];
    const doble = (quien: string) =>
      new Proxy(
        {},
        {
          get: (_objeto, metodo: string) =>
            metodo === 'then'
              ? undefined
              : () => {
                  pedidos.push(`${quien}.${metodo}`);
                  return Promise.resolve(
                    metodo === 'listarCategorias'
                      ? [{ id: 'c', nombre: 'Tortas', descripcion: 'x' }]
                      : { archivo: Buffer.from('x'), nombre: 'a.pdf' },
                  );
                },
        },
      ) as never;
    const controlador = new ReportesController(
      doble('ventas'),
      doble('capacidad'),
      doble('stock'),
      doble('rentabilidad'),
      doble('campana'),
      doble('productos'),
    );
    const rutas = Object.getOwnPropertyNames(
      ReportesController.prototype,
    ).filter((n) => n !== 'constructor');

    const respuestas: unknown[] = [];
    for (const ruta of rutas) {
      const metodo = (
        controlador as unknown as Record<string, (a: unknown) => unknown>
      )[ruta];
      respuestas.push(await metodo.call(controlador, {}));
    }

    expect(pedidos).toHaveLength(rutas.length);
    expect(new Set(pedidos).size).toBe(rutas.length);
    expect(respuestas[rutas.indexOf('categorias')]).toEqual([
      { id: 'c', nombre: 'Tortas' },
    ]);
  });
});
