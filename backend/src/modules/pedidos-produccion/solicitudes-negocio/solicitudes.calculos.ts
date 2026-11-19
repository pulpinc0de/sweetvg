import {
  ErrorDeCampo,
  ErrorDeCampos,
} from '../../../common/errores/excepciones';
import { formatearFecha, sumarDias } from '../../../common/utils/fechas';
import { multiplicarMonto, sumarMontos } from '../../../common/utils/dinero';
import {
  Cubierta,
  TipoPedido,
  type TipoPedido as TipoPedidoTipo,
} from './entities/solicitud-pedido-online.entity';

/** Por cada persona se calculan 100 g de torta: 10 porciones por kilo. */
export const PORCIONES_POR_KILO = 10;

/** La mesa dulce se pide siempre en múltiplos de 6 unidades. */
export const MULTIPLO_MESA_DULCE = 6;

/** Cuántas horas tiene un día corrido: el plazo de respuesta se cuenta en días corridos. */
const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Cuántos días corridos de anticipación exige cada tipo de pedido, según la configuración. */
export function anticipacionMinimaDias(
  tipo: TipoPedidoTipo,
  config: {
    anticipacionMinimaTortaDias: number;
    anticipacionMinimaMesaDulceDias: number;
    anticipacionMinimaTortaMesaDulceDias: number;
  },
): number {
  if (tipo === TipoPedido.Torta) return config.anticipacionMinimaTortaDias;
  if (tipo === TipoPedido.MesaDulce) {
    return config.anticipacionMinimaMesaDulceDias;
  }
  return config.anticipacionMinimaTortaMesaDulceDias;
}

/** El último día que se puede elegir para retirar un pedido personalizado (`AAAA-MM-DD`). */
export const fechaMaximaDeRetiro = (hoy: string, maximaDias: number): string =>
  sumarDias(hoy, maximaDias);

/**
 * Un pedido personalizado no se puede encargar con más anticipación que la máxima configurada:
 * su precio queda fijo y los de los insumos cambian.
 */
export function validarAnticipacionMaxima(
  fecha: string,
  hoy: string,
  maximaDias: number,
): void {
  const limite = fechaMaximaDeRetiro(hoy, maximaDias);
  if (fecha > limite) {
    throw new ErrorDeCampo(
      'fecha',
      `Se puede encargar con hasta ${maximaDias} días de anticipación: elegí una fecha hasta el ${formatearFecha(limite)}.`,
    );
  }
}

/** Lo que hace falta de un piso para revisar cómo se arma la torta. */
export interface PisoParaArmar {
  forma?: string | null;
  formaPersonalizada?: string | null;
  /** Mientras el cliente arma la torta, un piso puede no tener peso todavía. */
  pesoKg?: number | null;
}

const formaEscrita = (texto?: string | null): string =>
  (texto ?? '').trim().toLocaleLowerCase('es');

/**
 * Revisa que la torta se pueda armar: lleva una sola forma en todos los pisos y ningún piso pesa
 * más que el que tiene abajo (puede pesar lo mismo). El piso 1 es la base.
 */
export function erroresDeArmado(
  pisos: PisoParaArmar[],
): Record<string, string[]> {
  const errores: Record<string, string[]> = {};
  const [base] = pisos;
  pisos.forEach((piso, i) => {
    if (i === 0) return;
    const mismaForma =
      !piso.forma ||
      !base.forma ||
      (piso.forma === base.forma &&
        formaEscrita(piso.formaPersonalizada) ===
          formaEscrita(base.formaPersonalizada));
    if (!mismaForma) {
      errores[`pisos.${i}.forma`] = [
        'Todos los pisos de la torta tienen que tener la misma forma.',
      ];
    }
    const deAbajo = pisos[i - 1];
    if (
      typeof piso.pesoKg === 'number' &&
      typeof deAbajo.pesoKg === 'number' &&
      piso.pesoKg > deAbajo.pesoKg
    ) {
      const kilos = String(deAbajo.pesoKg).replace('.', ',');
      errores[`pisos.${i}.pesoKg`] = [
        `El piso ${i + 1} no puede pesar más que el piso ${i}, que va abajo (${kilos} kg).`,
      ];
    }
  });
  return errores;
}

export function validarArmadoDeTorta(pisos: PisoParaArmar[]): void {
  const errores = erroresDeArmado(pisos);
  if (Object.keys(errores).length > 0) throw new ErrorDeCampos(errores);
}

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

/**
 * Lo que el negocio suma a una torta además del peso por el precio del kilo: un monto fijo y la
 * mano de obra (horas por el valor de la hora).
 */
export interface CostosDeTorta {
  montoFijo: number;
  horasManoObra: number;
}

/** Lo que configura el negocio para cobrar la torta según su cubierta. */
export interface TarifaDeCubierta {
  precioPorKilo: number;
  montoFijo: number;
  horasManoObraPorKilo: number;
  /** El valor de la hora de trabajo. */
  valorHora: number;
}

/** Los parámetros de los que sale la tarifa de cada cubierta. */
export interface ParametrosDeTarifa {
  montoFijoCubiertaCrema: number;
  montoFijoCubiertaPastaAzucar: number;
  horasManoObraPorKiloCrema: number;
  horasManoObraPorKiloPastaAzucar: number;
  costoManoObraHora: number;
}

/** La tarifa de una cubierta: su precio por kilo (del catálogo) y lo que configuró el negocio. */
export function tarifaDeCubierta(
  cubierta: Cubierta,
  precioPorKilo: number,
  parametros: ParametrosDeTarifa,
): TarifaDeCubierta {
  const crema = cubierta === Cubierta.Crema;
  return {
    precioPorKilo,
    montoFijo: crema
      ? parametros.montoFijoCubiertaCrema
      : parametros.montoFijoCubiertaPastaAzucar,
    horasManoObraPorKilo: crema
      ? parametros.horasManoObraPorKiloCrema
      : parametros.horasManoObraPorKiloPastaAzucar,
    valorHora: parametros.costoManoObraHora,
  };
}

export interface PrecioDeTorta {
  /** Peso total por el precio del kilo de la cubierta. */
  precioBase: number;
  montoFijoCubierta: number;
  /** Peso total por las horas de trabajo por kilo. */
  horasManoObra: number;
  /** Las horas de trabajo por el valor de la hora. */
  manoObra: number;
  total: number;
}

/**
 * El precio de una torta, sin intervención de nadie: peso × precio del kilo de la cubierta +
 * monto fijo de la cubierta + peso × horas de trabajo por kilo × valor de la hora.
 */
export function calcularPrecioTorta(
  pesoTotalKg: number,
  tarifa: TarifaDeCubierta,
): PrecioDeTorta {
  const precioBase = redondearCentavos(pesoTotalKg * tarifa.precioPorKilo);
  const horasManoObra = redondearCentavos(
    pesoTotalKg * tarifa.horasManoObraPorKilo,
  );
  const manoObra = redondearCentavos(horasManoObra * tarifa.valorHora);
  return {
    precioBase,
    montoFijoCubierta: tarifa.montoFijo,
    horasManoObra,
    manoObra,
    total: sumarMontos([precioBase, tarifa.montoFijo, manoObra]),
  };
}

/** El desglose que se guarda con el pedido: los valores vigentes al tomarlo. */
export interface DesgloseDeTorta {
  precioKiloCubiertaAplicado: number;
  montoFijoCubiertaAplicado: number;
  horasManoObraPorKiloAplicadas: number;
  horasManoObra: number;
  valorHoraAplicado: number;
}

export function desgloseDeTorta(
  pesoTotalKg: number,
  tarifa: TarifaDeCubierta,
): DesgloseDeTorta {
  return {
    precioKiloCubiertaAplicado: tarifa.precioPorKilo,
    montoFijoCubiertaAplicado: tarifa.montoFijo,
    horasManoObraPorKiloAplicadas: tarifa.horasManoObraPorKilo,
    horasManoObra: calcularPrecioTorta(pesoTotalKg, tarifa).horasManoObra,
    valorHoraAplicado: tarifa.valorHora,
  };
}

/**
 * Lo que se sumó a una torta según su desglose guardado: el monto fijo de la cubierta y, en los
 * pedidos anteriores al precio automático, el diseño y los insumos especiales.
 */
export function costosDeEstimacion(estimacion: {
  costoDiseno: number | null;
  montoInsumosEspeciales: number | null;
  montoFijoCubiertaAplicado: number | null;
  horasManoObra: number;
}): CostosDeTorta {
  return {
    montoFijo: sumarMontos([
      estimacion.costoDiseno ?? 0,
      estimacion.montoInsumosEspeciales ?? 0,
      estimacion.montoFijoCubiertaAplicado ?? 0,
    ]),
    horasManoObra: estimacion.horasManoObra,
  };
}

export interface Presupuesto {
  /** Horas de trabajo por el valor de la hora vigente. */
  manoObra: number;
  /** Monto fijo + mano de obra (lo que se suma al precio base). */
  subtotalEstimacion: number;
  /** Peso por precio del kilo, más la estimación. Cero si no hay torta. */
  totalTorta: number;
  totalMesaDulce: number;
  total: number;
  sena: number;
  saldo: number;
}

/**
 * El precio de un pedido: la torta (precio base más monto fijo y mano de obra) y la mesa dulce,
 * con la seña y el saldo. Sin torta (`precioBaseTorta` nulo) no hay agregados.
 */
export function calcularPresupuesto(datos: {
  precioBaseTorta: number | null;
  costos: CostosDeTorta | null;
  valorHora: number;
  subtotalMesaDulce: number | null;
  porcentajeSena: number;
}): Presupuesto {
  const { precioBaseTorta, costos, valorHora, subtotalMesaDulce } = datos;
  const manoObra = costos
    ? redondearCentavos(costos.horasManoObra * valorHora)
    : 0;
  const subtotalEstimacion = costos
    ? sumarMontos([costos.montoFijo, manoObra])
    : 0;
  const totalTorta =
    precioBaseTorta === null
      ? 0
      : sumarMontos([precioBaseTorta, subtotalEstimacion]);
  const totalMesaDulce = subtotalMesaDulce ?? 0;
  const total = sumarMontos([totalTorta, totalMesaDulce]);
  const sena = calcularSena(total, datos.porcentajeSena);
  return {
    manoObra,
    subtotalEstimacion,
    totalTorta,
    totalMesaDulce,
    total,
    sena,
    saldo: sumarMontos([total, -sena]),
  };
}
