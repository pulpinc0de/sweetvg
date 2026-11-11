import { multiplicarMonto, sumarMontos } from '../../../common/utils/dinero';
import {
  TipoPedido,
  type TipoPedido as TipoPedidoTipo,
} from '../../pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';

/** Por cada persona se calculan 100 g de torta: 10 porciones por kilo. */
export const PORCIONES_POR_KILO = 10;

/** La mesa dulce se pide siempre en múltiplos de 6 unidades. */
export const MULTIPLO_MESA_DULCE = 6;

/** Cuántas horas tiene un día corrido: el plazo de respuesta se cuenta en días corridos. */
const MS_POR_DIA = 24 * 60 * 60 * 1000;

export const incluyeTorta = (tipo: TipoPedidoTipo): boolean =>
  tipo !== TipoPedido.MesaDulce;

export const incluyeMesaDulce = (tipo: TipoPedidoTipo): boolean =>
  tipo !== TipoPedido.Torta;

const redondearCentavos = (monto: number): number =>
  Math.round(monto * 100) / 100;

/** Las porciones estimadas de un piso: 10 por kilo, redondeadas al entero más cercano. */
export function porcionesDePeso(pesoKg: number): number {
  return Math.round(pesoKg * PORCIONES_POR_KILO);
}

export interface PisoCalculado {
  numeroPiso: number;
  pesoKg: number;
  porciones: number;
}

export interface TortaCalculada {
  pisos: PisoCalculado[];
  pesoTotalKg: number;
  porcionesTotales: number;
  /** Peso total por el precio del kilo de la cubierta elegida. */
  precioBase: number;
}

/** Peso, porciones y precio base de una torta. Cada piso numerado en el orden en que viene. */
export function calcularTorta(
  pesosPorPiso: number[],
  precioPorKilo: number,
): TortaCalculada {
  const pisos = pesosPorPiso.map((pesoKg, indice) => ({
    numeroPiso: indice + 1,
    pesoKg,
    porciones: porcionesDePeso(pesoKg),
  }));
  const pesoTotalKg = redondearCentavos(
    pisos.reduce((total, piso) => total + piso.pesoKg, 0),
  );
  return {
    pisos,
    pesoTotalKg,
    porcionesTotales: porcionesDePeso(pesoTotalKg),
    precioBase: redondearCentavos(pesoTotalKg * precioPorKilo),
  };
}

/** El precio de una unidad de mesa dulce: el de la presentación (la docena) dividido sus unidades. */
export function precioPorUnidad(
  precioPresentacion: number,
  unidadesPresentacion: number,
): number {
  return redondearCentavos(precioPresentacion / unidadesPresentacion);
}

export interface LineaDeMesaDulce {
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export function calcularLineaDeMesaDulce(
  cantidad: number,
  precioUnitario: number,
): LineaDeMesaDulce {
  return {
    cantidad,
    precioUnitario,
    subtotal: multiplicarMonto(precioUnitario, cantidad),
  };
}

export const sumarSubtotales = (lineas: { subtotal: number }[]): number =>
  sumarMontos(lineas.map((l) => l.subtotal));

/** La seña es un porcentaje del total, redondeada al centavo. */
export function calcularSena(total: number, porcentaje: number): number {
  return redondearCentavos((total * porcentaje) / 100);
}

/** Hasta cuándo tiene el negocio para responder: días corridos desde el envío. */
export function fechaLimiteDeRespuesta(enviada: Date, plazoDias: number): Date {
  return new Date(enviada.getTime() + plazoDias * MS_POR_DIA);
}
