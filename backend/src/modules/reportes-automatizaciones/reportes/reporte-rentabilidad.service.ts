import { Injectable } from '@nestjs/common';
import { ErrorDeCampo } from '../../../common/errores/excepciones';
import { formatearMonto, sumarMontos } from '../../../common/utils/dinero';
import {
  fechaLocalISO,
  instanteLocal,
  sumarDias,
} from '../../../common/utils/fechas';
import {
  ExcelService,
  type HojaExcel,
} from '../../../integraciones/excel/excel.service';
import {
  type GrupoPdf,
  PdfService,
} from '../../../integraciones/pdf/pdf.service';
import { LotesService } from '../../inventario-catalogo/insumos/lotes.service';
import { PreciosService } from '../../inventario-catalogo/precios/precios.service';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import { NombreEstadoPedido } from '../../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import { InsumosDelPedidoService } from '../../pedidos-produccion/pedidos/insumos-del-pedido.service';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { EstadoPago } from '../../punto-venta/pagos/entities/pago.entity';
import {
  CanalOrigenVenta,
  type Venta,
} from '../../punto-venta/ventas/entities/venta.entity';
import { VentasService } from '../../punto-venta/ventas/ventas.service';
import { SOLO_TORTAS } from './dto/consultar-evolucion-rentabilidad.dto';
import type { ConsultarReporteRentabilidadDto } from './dto/consultar-reporte-rentabilidad.dto';
import type {
  EvolucionRentabilidad,
  ResultadoDelPeriodo,
} from './dto/respuesta-evolucion-rentabilidad.dto';
import type {
  OpcionProducto,
  ReporteRentabilidad,
  Rentabilidad,
  SenaRetenida,
} from './dto/respuesta-reporte-rentabilidad.dto';
import {
  CanalReporte,
  ETIQUETAS_CANAL_REPORTE,
} from './dto/respuesta-reporte-ventas.dto';
import {
  calcularRentabilidad,
  LEYENDA_TORTAS,
  LEYENDA_TORTAS_PARCIAL,
  type RenglonRentable,
  rentabilidadDeTortas,
  resumenDelPeriodo,
  type TortaVendida,
} from './reporte-rentabilidad.calculos';
import { repartirTotal } from './reporte-ventas.calculos';
import { completarPeriodo } from './reporte-ventas.service';
import { fechaCorta } from './reportes.formato';

export const SIN_VENTAS = 'Sin ventas en el período seleccionado.';
export const SIN_COSTO = 'Sin costo registrado';

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/** Los `cantidad` meses (`AAAA-MM`) que terminan en el de `hoy`, del más viejo al actual. */
function ultimosMeses(hoy: string, cantidad: number): string[] {
  const [anio, mes] = hoy.split('-').map(Number);
  return Array.from({ length: cantidad }, (_, i) =>
    new Date(Date.UTC(anio, mes - cantidad + i, 1)).toISOString().slice(0, 7),
  );
}

const nombreDe = (persona?: { nombre: string; apellido: string } | null) =>
  persona ? `${persona.nombre} ${persona.apellido}` : 'Consumidor final';

/** Lo vendido en el período, ya separado en renglones de productos y tortas personalizadas. */
interface VendidoEnElPeriodo {
  renglones: (RenglonRentable & { canal: CanalReporte })[];
  tortas: TortaVendida[];
}

/** Reporte de Rentabilidad por Producto/Categoría (UC-65): consulta, PDF y Excel. */
@Injectable()
export class ReporteRentabilidadService {
  constructor(
    private readonly ventas: VentasService,
    private readonly pedidos: PedidosService,
    private readonly productos: ProductosService,
    private readonly precios: PreciosService,
    private readonly pdf: PdfService,
    private readonly excel: ExcelService,
    private readonly lotes: LotesService,
    private readonly insumosDelPedido: InsumosDelPedidoService,
  ) {}

  /** Los productos del catálogo (también los desactivados, que pueden tener ventas). */
  async opcionesDeProducto(): Promise<OpcionProducto[]> {
    const { filas } = await this.productos.buscarParaGestion({
      pagina: 1,
      limite: 1000,
    });
    return filas.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      categoriaId: p.categoria.id,
    }));
  }

  async generar(
    datos: ConsultarReporteRentabilidadDto,
  ): Promise<ReporteRentabilidad> {
    const { desde, hasta } = completarPeriodo({
      desde: datos.desde,
      hasta: datos.hasta,
    });
    const filtros = await this.describirFiltros(datos, desde, hasta);
    const inicio = instanteLocal(desde, '00:00');
    const fin = new Date(
      instanteLocal(sumarDias(hasta, 1), '00:00').getTime() - 1,
    );

    const [ventas, entregados] = await Promise.all([
      this.ventas.paraReporte(inicio, fin),
      this.pedidos.entregadosEntre(inicio, fin),
    ]);
    const insumos = await this.insumosDeTortas(entregados);
    const vendido = separar(ventas, entregados, insumos);
    const renglones = vendido.renglones.filter(
      (r) =>
        (!datos.canal || r.canal === datos.canal) &&
        (!datos.categoriaId || r.categoriaId === datos.categoriaId) &&
        (!datos.productoId || r.productoId === datos.productoId),
    );
    const conTortas =
      !datos.categoriaId &&
      !datos.productoId &&
      (!datos.canal || datos.canal === CanalReporte.PedidoPersonalizado);
    const tortas =
      conTortas && vendido.tortas.length > 0
        ? rentabilidadDeTortas(vendido.tortas)
        : null;

    const historial = await this.precios.historialDePresentaciones([
      ...new Set(renglones.map((r) => r.modalidadId)),
    ]);
    const { productos, categorias, total } = calcularRentabilidad(
      renglones,
      historial,
      inicio,
      fin,
    );
    const senasRetenidas = conTortas
      ? await this.senasRetenidas(inicio, fin)
      : null;
    return {
      filtros,
      hayVentas: renglones.length > 0 || tortas !== null,
      resumen: resumenDelPeriodo(total, tortas),
      productos,
      categorias,
      totalProductos: total,
      tortas: tortas ? { ...tortas, leyenda: leyendaDe(vendido.tortas) } : null,
      senasRetenidas,
    };
  }

  /**
   * La ganancia mes a mes, con el mismo criterio que el reporte (cada venta con el costo que tenía
   * ese día). Se puede ver todo, una categoría o las tortas personalizadas; las compras de insumos
   * solo acompañan a todo, porque no se pueden repartir.
   */
  async evolucionMensual(
    cantidad = 6,
    hoy = fechaLocalISO(),
    parte?: string,
  ): Promise<EvolucionRentabilidad> {
    const meses = ultimosMeses(hoy, cantidad);
    const inicio = instanteLocal(`${meses[0]}-01`, '00:00');
    const fin = new Date(
      instanteLocal(sumarDias(hoy, 1), '00:00').getTime() - 1,
    );
    const [ventas, entregados, compras] = await Promise.all([
      this.ventas.paraReporte(inicio, fin),
      this.pedidos.entregadosEntre(inicio, fin),
      parte ? null : this.lotes.comprasEntre(inicio, fin),
    ]);
    const insumos = await this.insumosDeTortas(entregados);
    const elegido = (
      delPeriodo: (momento: Date) => boolean,
    ): VendidoEnElPeriodo => {
      const { renglones, tortas } = separar(
        ventas.filter((v) => delPeriodo(momentoDeLaVenta(v))),
        entregados.filter((p) =>
          delPeriodo(momentoDelEstado(p, NombreEstadoPedido.Entregado)),
        ),
        insumos,
      );
      return {
        renglones: parte
          ? renglones.filter((r) => r.categoriaId === parte)
          : renglones,
        tortas: !parte || parte === SOLO_TORTAS ? tortas : [],
      };
    };
    const deTodoElPeriodo = elegido(() => true);
    const historial = await this.precios.historialDePresentaciones([
      ...new Set(deTodoElPeriodo.renglones.map((r) => r.modalidadId)),
    ]);

    const resultado = (
      delPeriodo: (momento: Date) => boolean,
    ): ResultadoDelPeriodo => {
      const vendido = elegido(delPeriodo);
      const { total } = calcularRentabilidad(
        vendido.renglones,
        historial,
        inicio,
        fin,
      );
      const resumen = resumenDelPeriodo(
        total,
        vendido.tortas.length > 0 ? rentabilidadDeTortas(vendido.tortas) : null,
      );
      return {
        vendido: resumen.ingresos,
        sinCosto: resumen.ingresosSinCosto,
        costo: resumen.costo ?? 0,
        ganancia: resumen.ganancia ?? 0,
        margen: resumen.margen,
        comprasInsumos:
          compras &&
          sumarMontos(
            compras
              .filter((c) => delPeriodo(c.fechaIngreso))
              .map((c) => c.monto),
          ),
      };
    };

    return {
      meses: meses.map((mes) => ({
        mes,
        etiqueta: `${MESES_CORTOS[Number(mes.slice(5)) - 1]} ${mes.slice(2, 4)}`,
        ...resultado((momento) => fechaLocalISO(momento).startsWith(mes)),
      })),
      total: resultado(() => true),
      avisoTortas: deTodoElPeriodo.tortas.some((t) => t.sinInsumos)
        ? LEYENDA_TORTAS_PARCIAL
        : null,
    };
  }

  /** Lo que costaron los insumos de las tortas entregadas, por pedido. */
  private insumosDeTortas(entregados: Pedido[]): Promise<Map<string, number>> {
    return this.insumosDelPedido.costoDeInsumosDeTortas(
      entregados
        .filter((p) => (p.pisos?.length ?? 0) > 0)
        .map((p) => ({
          id: p.id,
          cubierta: p.cubierta,
          pisos: p.pisos,
          detalles: p.detalles ?? [],
        })),
    );
  }

  async pdfDelReporte(
    datos: ConsultarReporteRentabilidadDto,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const reporte = await this.generar(datos);
    const { filtros, resumen } = reporte;
    const archivo = await this.pdf.reporte({
      titulo: 'Rentabilidad por producto',
      filtros: lineasDeFiltros(filtros),
      indicadores: [
        { etiqueta: 'Ingresos', valor: formatearMonto(resumen.ingresos) },
        { etiqueta: 'Costo', valor: montoOSinCosto(resumen.costo) },
        { etiqueta: 'Ganancia', valor: montoOSinCosto(resumen.ganancia) },
        { etiqueta: 'Margen sobre ventas', valor: margen(resumen.margen) },
      ],
      secciones: [
        {
          titulo: 'Por categoría',
          filas: reporte.categorias.map((c) => ({
            etiqueta: `${c.nombre} (${c.productos} ${c.productos === 1 ? 'producto' : 'productos'})`,
            valor: resumenCorto(c),
          })),
        },
        ...(reporte.tortas
          ? [
              {
                titulo: 'Tortas personalizadas',
                filas: [
                  {
                    etiqueta: `${reporte.tortas.unidades} ${reporte.tortas.unidades === 1 ? 'torta' : 'tortas'} · ${LEYENDA_TORTAS}`,
                    valor: resumenCorto(reporte.tortas),
                  },
                ],
              },
            ]
          : []),
        ...(reporte.senasRetenidas
          ? [
              {
                titulo:
                  'Señas retenidas por pedidos cancelados (ingresos sin costo)',
                filas: reporte.senasRetenidas.pedidos.map((s) => ({
                  etiqueta: `${s.pedido} · ${s.cliente} · cancelado el ${fechaCorta(s.fecha)}`,
                  valor: formatearMonto(s.monto),
                })),
              },
            ]
          : []),
      ],
      columnasDetalle: [
        'Presentación',
        'Unidades',
        'Ingresos',
        'Costo',
        'Margen',
      ],
      proporcionesDetalle: [0.28, 0.1, 0.17, 0.17, 0.12],
      detalle: reporte.categorias.map((categoria): GrupoPdf => ({
        titulo: `Categoría: ${categoria.nombre}`,
        subgrupos: reporte.productos
          .filter((p) => p.categoria === categoria.nombre)
          .map((producto) => ({
            titulo: producto.nombre,
            filas: producto.presentaciones.map((p) => ({
              columnas: [
                p.costoCambio ? `${p.nombre} (cambió el costo)` : p.nombre,
                String(p.unidades),
                formatearMonto(p.ingresos),
                montoOSinCosto(p.costo),
                margen(p.margen),
              ],
              monto: p.ganancia ?? undefined,
            })),
            subtotal: {
              texto: `Subtotal ${producto.nombre}: margen ${margen(producto.margen)}`,
              monto: producto.ganancia ?? undefined,
            },
          })),
        subtotal: {
          texto: `Subtotal ${categoria.nombre}: ingresos ${formatearMonto(categoria.ingresos)} · margen ${margen(categoria.margen)}`,
          monto: categoria.ganancia ?? undefined,
        },
      })),
      totalGeneral: {
        texto: `TOTAL PRODUCTOS: ingresos ${formatearMonto(reporte.totalProductos.ingresos)} · margen ${margen(reporte.totalProductos.margen)}`,
        monto: reporte.totalProductos.ganancia ?? undefined,
      },
      sinDatos: SIN_VENTAS,
    });
    return {
      archivo,
      nombre: `reporte-rentabilidad-${filtros.desde}-a-${filtros.hasta}.pdf`,
    };
  }

  async excelDelReporte(
    datos: ConsultarReporteRentabilidadDto,
  ): Promise<{ archivo: Buffer; nombre: string }> {
    const reporte = await this.generar(datos);
    const columnasRentabilidad = [
      { titulo: 'Unidades', ancho: 10, formato: 'numero' as const },
      { titulo: 'Ingresos', ancho: 16, formato: 'moneda' as const },
      { titulo: 'Costo', ancho: 16, formato: 'moneda' as const },
      { titulo: 'Ganancia', ancho: 16, formato: 'moneda' as const },
      {
        titulo: 'Margen sobre ventas (%)',
        ancho: 14,
        formato: 'numero' as const,
      },
      { titulo: 'Observaciones', ancho: 40 },
    ];
    const valores = (r: Rentabilidad, observacion = '') => [
      r.unidades,
      r.ingresos,
      r.costo ?? '',
      r.ganancia ?? '',
      r.margen ?? '',
      [
        observacion,
        r.costo === null ? SIN_COSTO : '',
        r.costo !== null && r.ingresosSinCosto > 0
          ? `Ingresos sin costo registrado: ${formatearMonto(r.ingresosSinCosto)}`
          : '',
        r.costoCambio ? 'El costo cambió en el período' : '',
      ]
        .filter(Boolean)
        .join(' · '),
    ];
    const porProducto: HojaExcel = {
      nombre: 'Por producto',
      titulo: 'Reporte de rentabilidad · Por producto',
      lineas: lineasDeFiltros(reporte.filtros),
      columnas: [
        { titulo: 'Categoría', ancho: 22 },
        { titulo: 'Producto', ancho: 28 },
        { titulo: 'Presentación', ancho: 22 },
        ...columnasRentabilidad,
      ],
      filas: [
        ...reporte.productos.flatMap((producto) =>
          producto.presentaciones.map((p) => [
            producto.categoria,
            producto.nombre,
            p.nombre,
            ...valores(p),
          ]),
        ),
        ...(reporte.tortas
          ? [
              [
                '—',
                'Tortas personalizadas',
                '—',
                ...valores(reporte.tortas, LEYENDA_TORTAS),
              ],
            ]
          : []),
      ],
      conFiltros: true,
    };
    const porCategoria: HojaExcel = {
      nombre: 'Por categoría',
      titulo: 'Reporte de rentabilidad · Por categoría',
      lineas: lineasDeFiltros(reporte.filtros),
      columnas: [{ titulo: 'Categoría', ancho: 26 }, ...columnasRentabilidad],
      filas: [
        ...reporte.categorias.map((c) => [c.nombre, ...valores(c)]),
        ['Total productos', ...valores(reporte.totalProductos)],
      ],
    };
    const hojas = [porProducto, porCategoria];
    if (reporte.senasRetenidas) {
      hojas.push({
        nombre: 'Señas retenidas',
        titulo: 'Reporte de rentabilidad · Señas retenidas',
        lineas: lineasDeFiltros(reporte.filtros),
        columnas: [
          { titulo: 'Pedido', ancho: 16 },
          { titulo: 'Cliente', ancho: 28 },
          { titulo: 'Cancelado el', ancho: 14 },
          { titulo: 'Seña retenida', ancho: 16, formato: 'moneda' },
        ],
        filas: reporte.senasRetenidas.pedidos.map((s) => [
          s.pedido,
          s.cliente,
          fechaCorta(s.fecha),
          s.monto,
        ]),
      });
    }
    return {
      archivo: await this.excel.generar(hojas),
      nombre: `reporte-rentabilidad-${reporte.filtros.desde}-a-${reporte.filtros.hasta}.xlsx`,
    };
  }

  /** Lo que quedó cobrado de los pedidos cancelados en el período: la seña no se reintegra. */
  private async senasRetenidas(
    inicio: Date,
    fin: Date,
  ): Promise<{ total: number; pedidos: SenaRetenida[] }> {
    const cancelados = await this.pedidos.canceladosEntre(inicio, fin);
    const pedidos = cancelados
      .map((pedido) => ({
        pedido: `Pedido N° ${pedido.numeroPedido}`,
        cliente: nombreDe(pedido.cliente?.persona),
        fecha: fechaLocalISO(
          momentoDelEstado(pedido, NombreEstadoPedido.Cancelado),
        ),
        monto: sumarMontos(
          (pedido.pagos ?? [])
            .filter((p) => p.estado === EstadoPago.Completado)
            .map((p) => p.monto),
        ),
      }))
      .filter((s) => s.monto > 0);
    return { total: sumarMontos(pedidos.map((s) => s.monto)), pedidos };
  }

  /** Los filtros como los lee una persona. Si una categoría o un producto no existe, se avisa. */
  private async describirFiltros(
    datos: ConsultarReporteRentabilidadDto,
    desde: string,
    hasta: string,
  ) {
    const [categoria, producto] = await Promise.all([
      datos.categoriaId
        ? this.productos.buscarCategoria(datos.categoriaId)
        : null,
      datos.productoId
        ? this.opcionesDeProducto().then((opciones) =>
            opciones.find((p) => p.id === datos.productoId),
          )
        : null,
    ]);
    if (datos.categoriaId && !categoria) {
      throw new ErrorDeCampo('categoriaId', 'Elegí una categoría de la lista.');
    }
    if (datos.productoId && !producto) {
      throw new ErrorDeCampo('productoId', 'Elegí un producto de la lista.');
    }
    return {
      desde,
      hasta,
      canal: datos.canal ? ETIQUETAS_CANAL_REPORTE[datos.canal] : 'Todos',
      categoria: categoria?.nombre ?? 'Todas',
      producto: producto?.nombre ?? 'Todos',
    };
  }
}

/** Una compra online cuenta por la fecha de su pago; el mostrador, por la de la venta. */
function momentoDeLaVenta(venta: Venta): Date {
  return venta.canalOrigen === CanalOrigenVenta.Online && venta.pago
    ? venta.pago.fechaHora
    : venta.fechaHora;
}

/** El momento en que el pedido pasó al estado indicado (el último, si pasó más de una vez). */
function momentoDelEstado(pedido: Pedido, estado: NombreEstadoPedido): Date {
  const cambios = (pedido.cambios ?? [])
    .filter((c) => c.estado.nombre === estado)
    .sort((a, b) => b.fechaHora.getTime() - a.fechaHora.getTime());
  return cambios[0]?.fechaHora ?? pedido.fechaEntregaComprometida;
}

/**
 * Separa lo vendido en renglones de productos (con lo que se cobró por cada uno) y tortas
 * personalizadas. En el mostrador, el descuento se reparte entre los renglones; las compras online
 * cuentan por la fecha del pago y los pedidos por la fecha en que se entregaron.
 */
export function separar(
  ventas: Venta[],
  entregados: Pedido[],
  insumosDeTortas: Map<string, number> = new Map(),
): VendidoEnElPeriodo {
  const renglones: VendidoEnElPeriodo['renglones'] = [];
  for (const venta of ventas) {
    const esOnline = venta.canalOrigen === CanalOrigenVenta.Online;
    const momento = momentoDeLaVenta(venta);
    const detalles = venta.detalles ?? [];
    const montos = repartirTotal(
      detalles.map((d) => d.cantidad * d.precioUnitario),
      venta.montoTotal,
    );
    detalles.forEach((d, i) =>
      renglones.push({
        canal: esOnline ? CanalReporte.TiendaOnline : CanalReporte.Mostrador,
        momento,
        modalidadId: d.modalidad.id,
        presentacion: d.modalidad.nombre,
        productoId: d.producto.id,
        producto: d.producto.nombre,
        categoriaId: d.producto.categoria.id,
        categoria: d.producto.categoria.nombre,
        cantidad: d.cantidad,
        ingresos: montos[i],
      }),
    );
  }

  const tortas: TortaVendida[] = [];
  for (const pedido of entregados) {
    const momento = momentoDelEstado(pedido, NombreEstadoPedido.Entregado);
    const detalles = pedido.detalles ?? [];
    const montos = detalles.map(
      (d) => Math.round(d.cantidad * d.precioUnitario * 100) / 100,
    );
    detalles.forEach((d, i) =>
      renglones.push({
        canal: CanalReporte.PedidoPersonalizado,
        momento,
        modalidadId: d.modalidad.id,
        presentacion: d.modalidad.nombre,
        productoId: d.producto.id,
        producto: d.producto.nombre,
        categoriaId: d.producto.categoria.id,
        categoria: d.producto.categoria.nombre,
        cantidad: d.cantidad,
        ingresos: montos[i],
      }),
    );
    const torta = sumarMontos([pedido.montoTotal, -sumarMontos(montos)]);
    if (torta > 0) {
      const e = pedido.estimacion;
      const insumos = insumosDeTortas.get(pedido.id);
      tortas.push({
        sinInsumos: insumos === undefined,
        ingresos: torta,
        costo: e
          ? sumarMontos([
              insumos ?? 0,
              e.costoDiseno ?? 0,
              e.montoInsumosEspeciales ?? 0,
              e.montoFijoCubiertaAplicado ?? 0,
              Math.round(e.horasManoObra * e.valorHoraAplicado * 100) / 100,
            ])
          : null,
      });
    }
  }
  return { renglones, tortas };
}

const leyendaDe = (tortas: TortaVendida[]) =>
  tortas.some((t) => t.sinInsumos) ? LEYENDA_TORTAS_PARCIAL : LEYENDA_TORTAS;

function lineasDeFiltros(filtros: ReporteRentabilidad['filtros']): string[] {
  return [
    `Período: ${fechaCorta(filtros.desde)} al ${fechaCorta(filtros.hasta)}`,
    `Canal: ${filtros.canal}`,
    `Categoría: ${filtros.categoria}`,
    `Producto: ${filtros.producto}`,
  ];
}

const montoOSinCosto = (monto: number | null) =>
  monto === null ? SIN_COSTO : formatearMonto(monto);

const margen = (valor: number | null) =>
  valor === null ? '—' : `${valor.toLocaleString('es-AR')} %`;

const resumenCorto = (r: Rentabilidad) =>
  `${formatearMonto(r.ingresos)} · ganancia ${montoOSinCosto(r.ganancia)} · ${margen(r.margen)}`;
