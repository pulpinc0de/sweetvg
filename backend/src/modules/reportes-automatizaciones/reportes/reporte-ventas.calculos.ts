import { sumarMontos } from '../../../common/utils/dinero';
import { diaDeLaSemana, sumarDias } from '../../../common/utils/fechas';
import {
  CanalReporte,
  type CanalDelDetalle,
  ETIQUETAS_CANAL_REPORTE,
  type ParticipacionCanal,
  type ProductoVendido,
  type PuntoDeEvolucion,
  type Totales,
} from './dto/respuesta-reporte-ventas.dto';

/** Hasta cuántos días se agrupa por día; con más, por semana. */
export const MAXIMO_DIAS_POR_DIA = 31;
const CANTIDAD_MAS_VENDIDOS = 5;

/** Un renglón vendido, ya con su parte del descuento de la venta. */
export interface RenglonVendido {
  /** Identifica la presentación (o "torta-personalizada"), para agrupar. */
  clave: string;
  descripcion: string;
  categoriaId: string | null;
  cantidad: number;
  monto: number;
}

/** Una venta o un pedido entregado, ya llevado a la forma común del reporte. */
export interface TransaccionVendida {
  canal: CanalReporte;
  comprobante: string;
  /** `AAAA-MM-DD`, en hora de Argentina. */
  fecha: string;
  /** `HH:mm`. */
  hora: string;
  clienteId: string | null;
  cliente: string;
  medioPago: string;
  monto: number;
  renglones: RenglonVendido[];
}

export interface CriteriosReporte {
  desde: string;
  hasta: string;
  canal?: CanalReporte;
  categoriaId?: string;
  clienteId?: string;
}

export interface CalculoReporteVentas {
  resumen: Totales;
  porCanal: ParticipacionCanal[];
  masVendidosPorUnidades: ProductoVendido[];
  masVendidosPorMonto: ProductoVendido[];
  agrupacion: 'dia' | 'semana';
  evolucion: PuntoDeEvolucion[];
  detalle: CanalDelDetalle[];
}

/**
 * Reparte el total cobrado entre los renglones en proporción a su subtotal (así un descuento
 * sobre la venta se reparte entre sus productos). El último renglón absorbe el redondeo para que
 * la suma dé exactamente el total.
 */
export function repartirTotal(subtotales: number[], total: number): number[] {
  const bruto = sumarMontos(subtotales);
  if (bruto === 0) return subtotales.map(() => 0);
  const partes = subtotales.map(
    (subtotal) => Math.round(((subtotal * total) / bruto) * 100) / 100,
  );
  const diferencia = sumarMontos([total, -sumarMontos(partes.slice(0, -1))]);
  partes[partes.length - 1] = diferencia;
  return partes;
}

function totales(montos: number[]): Totales {
  const total = sumarMontos(montos);
  return {
    cantidad: montos.length,
    total,
    ticketPromedio:
      montos.length === 0 ? 0 : Math.round((total / montos.length) * 100) / 100,
  };
}

const porcentaje = (parte: number, total: number) =>
  total === 0 ? 0 : Math.round((parte / total) * 1000) / 10;

/** Aplica los filtros. Con categoría, cada transacción queda solo con sus renglones de esa categoría. */
function filtrar(
  transacciones: TransaccionVendida[],
  criterios: CriteriosReporte,
): TransaccionVendida[] {
  return transacciones
    .filter((t) => !criterios.canal || t.canal === criterios.canal)
    .filter((t) => !criterios.clienteId || t.clienteId === criterios.clienteId)
    .flatMap((t) => {
      if (!criterios.categoriaId) return [t];
      const renglones = t.renglones.filter(
        (r) => r.categoriaId === criterios.categoriaId,
      );
      if (renglones.length === 0) return [];
      return [
        { ...t, renglones, monto: sumarMontos(renglones.map((r) => r.monto)) },
      ];
    });
}

function masVendidos(transacciones: TransaccionVendida[]) {
  const porClave = new Map<string, ProductoVendido>();
  for (const renglon of transacciones.flatMap((t) => t.renglones)) {
    const actual = porClave.get(renglon.clave) ?? {
      descripcion: renglon.descripcion,
      cantidad: 0,
      monto: 0,
    };
    actual.cantidad += renglon.cantidad;
    actual.monto = sumarMontos([actual.monto, renglon.monto]);
    porClave.set(renglon.clave, actual);
  }
  const todos = [...porClave.values()];
  const ordenar = (
    principal: (p: ProductoVendido) => number,
    secundario: (p: ProductoVendido) => number,
  ) =>
    [...todos]
      .sort(
        (a, b) =>
          principal(b) - principal(a) ||
          secundario(b) - secundario(a) ||
          a.descripcion.localeCompare(b.descripcion, 'es'),
      )
      .slice(0, CANTIDAD_MAS_VENDIDOS);
  return {
    porUnidades: ordenar(
      (p) => p.cantidad,
      (p) => p.monto,
    ),
    porMonto: ordenar(
      (p) => p.monto,
      (p) => p.cantidad,
    ),
  };
}

const diaCorto = (fecha: string) =>
  `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;
const lunesDe = (fecha: string) => sumarDias(fecha, 1 - diaDeLaSemana(fecha));

/** Un punto por día (o por semana) de todo el período, aunque no haya ventas ese día. */
function evolucion(
  transacciones: TransaccionVendida[],
  desde: string,
  hasta: string,
  agrupacion: 'dia' | 'semana',
): PuntoDeEvolucion[] {
  const claveDe = (fecha: string) =>
    agrupacion === 'dia' ? fecha : lunesDe(fecha);
  const puntos = new Map<string, PuntoDeEvolucion>();
  const paso = agrupacion === 'dia' ? 1 : 7;
  for (
    let fecha = claveDe(desde);
    fecha <= hasta;
    fecha = sumarDias(fecha, paso)
  ) {
    puntos.set(fecha, {
      desde: fecha,
      etiqueta:
        agrupacion === 'dia'
          ? diaCorto(fecha)
          : `Semana del ${diaCorto(fecha)}`,
      cantidad: 0,
      total: 0,
    });
  }
  for (const t of transacciones) {
    const punto = puntos.get(claveDe(t.fecha));
    if (!punto) continue;
    punto.cantidad += 1;
    punto.total = sumarMontos([punto.total, t.monto]);
  }
  return [...puntos.values()];
}

/** Corte de control: canal, después día, con subtotales en cada nivel. */
function detalle(
  transacciones: TransaccionVendida[],
  totalGeneral: number,
): CanalDelDetalle[] {
  return Object.values(CanalReporte).flatMap((canal) => {
    const delCanal = transacciones.filter((t) => t.canal === canal);
    if (delCanal.length === 0) return [];
    const fechas = [...new Set(delCanal.map((t) => t.fecha))].sort();
    const totalesCanal = totales(delCanal.map((t) => t.monto));
    return [
      {
        canal,
        etiqueta: ETIQUETAS_CANAL_REPORTE[canal],
        ...totalesCanal,
        porcentaje: porcentaje(totalesCanal.total, totalGeneral),
        dias: fechas.map((fecha) => {
          const delDia = delCanal
            .filter((t) => t.fecha === fecha)
            .sort((a, b) => a.hora.localeCompare(b.hora));
          return {
            fecha,
            ...totales(delDia.map((t) => t.monto)),
            transacciones: delDia.map((t) => ({
              comprobante: t.comprobante,
              hora: t.hora,
              cliente: t.cliente,
              medioPago: t.medioPago,
              monto: t.monto,
            })),
          };
        }),
      },
    ];
  });
}

export function diasDelPeriodo(desde: string, hasta: string): number {
  const [a, b] = [desde, hasta].map((f) => Date.parse(`${f}T00:00:00Z`));
  return Math.round((b - a) / 86_400_000) + 1;
}

/** Reporte de Ventas por Período (UC-63): todo se calcula acá, a partir de las transacciones. */
export function calcularReporteVentas(
  transacciones: TransaccionVendida[],
  criterios: CriteriosReporte,
): CalculoReporteVentas {
  const incluidas = filtrar(transacciones, criterios);
  const resumen = totales(incluidas.map((t) => t.monto));
  const canales = criterios.canal
    ? [criterios.canal]
    : Object.values(CanalReporte);
  const porCanal = canales.map((canal) => {
    const delCanal = totales(
      incluidas.filter((t) => t.canal === canal).map((t) => t.monto),
    );
    return {
      canal,
      etiqueta: ETIQUETAS_CANAL_REPORTE[canal],
      ...delCanal,
      porcentaje: porcentaje(delCanal.total, resumen.total),
    };
  });
  const { porUnidades, porMonto } = masVendidos(incluidas);
  const agrupacion =
    diasDelPeriodo(criterios.desde, criterios.hasta) <= MAXIMO_DIAS_POR_DIA
      ? 'dia'
      : 'semana';
  return {
    resumen,
    porCanal,
    masVendidosPorUnidades: porUnidades,
    masVendidosPorMonto: porMonto,
    agrupacion,
    evolucion: evolucion(
      incluidas,
      criterios.desde,
      criterios.hasta,
      agrupacion,
    ),
    detalle: detalle(incluidas, resumen.total),
  };
}
