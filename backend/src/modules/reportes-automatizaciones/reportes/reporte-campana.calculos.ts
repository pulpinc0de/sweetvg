import { formatearMonto, sumarMontos } from '../../../common/utils/dinero';
import {
  ETIQUETAS_SEGMENTO,
  ORDEN_SEGMENTOS,
  textoPorcentaje,
} from '../automatizaciones/campana-reactivacion/campana.calculos';
import { EstadoClienteCampana } from '../automatizaciones/campana-reactivacion/entities/cliente-campana.entity';
import type { SegmentoCampana } from '../automatizaciones/campana-reactivacion/entities/regla-cupon.entity';
import type {
  ComparacionDeGrupo,
  ComparacionDePorcentaje,
  EfectividadCampana,
} from './dto/respuesta-reporte-campana.dto';

/** Cuántos contactados necesita cada porcentaje para que el sistema recomiende uno. */
export const MINIMO_PARA_RECOMENDAR = 10;

const MS_POR_DIA = 24 * 60 * 60 * 1000;

export const ETIQUETAS_ESTADO_CAMPANA: Record<string, string> = {
  [EstadoClienteCampana.Contactado]: 'En seguimiento',
  [EstadoClienteCampana.Reactivado]: 'Reactivado',
  [EstadoClienteCampana.NoRespondio]: 'No respondió',
};

/** La compra en la que el cliente usó su cupón. */
export interface UsoDeCupon {
  /** Lo que se cobró (ya con el descuento). */
  monto: number;
  descuento: number;
  /** El costo de lo vendido el día de la venta (sin los productos que no tenían costo calculado). */
  costo: number;
  costoIncompleto: boolean;
}

export interface Compra {
  fechaHora: Date;
  monto: number;
}

export interface ContactoMedido {
  estado: string;
  /** El monto de la primera compra dentro del plazo (solo si se reactivó). */
  montoReactivacion: number | null;
  /** Todo lo que compró dentro del plazo (solo si se reactivó). */
  comprasEnPlazo: number;
  /** La compra con el cupón; nula si no lo usó. */
  usoCupon?: UsoDeCupon | null;
}

/**
 * Las compras de un cliente dentro del plazo de seguimiento de un contacto: desde el contacto
 * hasta `dias` días después. Si se reactivó, la primera es la compra de reactivación.
 */
export function medirContacto(
  contacto: { estado: string; fechaContacto: Date },
  compras: Compra[],
  dias: number,
): ContactoMedido {
  if (contacto.estado !== EstadoClienteCampana.Reactivado) {
    return {
      estado: contacto.estado,
      montoReactivacion: null,
      comprasEnPlazo: 0,
    };
  }
  const desde = contacto.fechaContacto.getTime();
  const hasta = desde + dias * MS_POR_DIA;
  const enPlazo = compras
    .filter(
      (c) => c.fechaHora.getTime() >= desde && c.fechaHora.getTime() <= hasta,
    )
    .sort((a, b) => a.fechaHora.getTime() - b.fechaHora.getTime());
  return {
    estado: contacto.estado,
    montoReactivacion: enPlazo[0]?.monto ?? null,
    comprasEnPlazo: sumarMontos(enPlazo.map((c) => c.monto)),
  };
}

/** Los indicadores de un grupo de contactos ya medidos. */
export function efectividad(contactos: ContactoMedido[]): EfectividadCampana {
  const cuantos = (estado: string) =>
    contactos.filter((c) => c.estado === estado).length;
  const reactivados = cuantos(EstadoClienteCampana.Reactivado);
  return {
    contactados: contactos.length,
    reactivados,
    noRespondieron: cuantos(EstadoClienteCampana.NoRespondio),
    enSeguimiento: cuantos(EstadoClienteCampana.Contactado),
    tasaReactivacion: tasa(reactivados, contactos.length),
    ventasAtribuidas: sumarMontos(contactos.map((c) => c.comprasEnPlazo)),
    usaronCupon: contactos.filter((c) => c.usoCupon).length,
    ventasConCupon: sumarMontos(contactos.map((c) => c.usoCupon?.monto ?? 0)),
    descuentoOtorgado: sumarMontos(
      contactos.map((c) => c.usoCupon?.descuento ?? 0),
    ),
  };
}

/** Parte / total × 100, con un decimal; nula si el total es cero. */
function tasa(parte: number, total: number): number | null {
  return total === 0 ? null : Math.round((parte / total) * 1000) / 10;
}

/** Un contacto con cupón, para comparar los porcentajes. */
export interface ContactoConCupon {
  segmento: SegmentoCampana;
  porcentaje: number;
  uso: UsoDeCupon | null;
}

/**
 * Compara los porcentajes del cupón dentro de cada grupo: cuántos lo usaron y cuánta ganancia dejó
 * cada uno por cliente contactado. Si los dos porcentajes que se están probando llegan al mínimo
 * de contactados, recomienda el que dejó más ganancia (a igualdad, el más bajo, que cuesta menos).
 * La recomendación no cambia nada: la decide el Administrador.
 */
export function compararPorcentajes(
  contactos: ContactoConCupon[],
  reglas: Map<
    SegmentoCampana,
    { porcentajePrincipal: number; porcentajePrueba: number }
  >,
  minimo = MINIMO_PARA_RECOMENDAR,
): ComparacionDeGrupo[] {
  return ORDEN_SEGMENTOS.flatMap((segmento) => {
    const delGrupo = contactos.filter((c) => c.segmento === segmento);
    if (delGrupo.length === 0) return [];
    const regla = reglas.get(segmento);
    const porcentajes = [...new Set(delGrupo.map((c) => c.porcentaje))]
      .sort((a, b) => a - b)
      .map((porcentaje) =>
        compararUno(
          porcentaje,
          delGrupo.filter((c) => c.porcentaje === porcentaje),
          regla,
        ),
      );
    return [
      {
        segmento,
        etiqueta: ETIQUETAS_SEGMENTO[segmento],
        porcentajes,
        ...recomendar(porcentajes, regla, minimo),
      },
    ];
  });
}

function compararUno(
  porcentaje: number,
  contactos: ContactoConCupon[],
  regla: { porcentajePrincipal: number; porcentajePrueba: number } | undefined,
): ComparacionDePorcentaje {
  const usos = contactos.flatMap((c) => (c.uso ? [c.uso] : []));
  const ventas = sumarMontos(usos.map((u) => u.monto));
  const costo = sumarMontos(usos.map((u) => u.costo));
  const ganancia = sumarMontos([ventas, -costo]);
  return {
    porcentaje,
    papel:
      regla?.porcentajePrincipal === porcentaje
        ? 'principal'
        : regla?.porcentajePrueba === porcentaje
          ? 'de prueba'
          : null,
    contactados: contactos.length,
    usaronCupon: usos.length,
    tasaUso: tasa(usos.length, contactos.length),
    ventasConCupon: ventas,
    descuentoOtorgado: sumarMontos(usos.map((u) => u.descuento)),
    costoVendido: costo,
    costoIncompleto: usos.some((u) => u.costoIncompleto),
    ganancia,
    gananciaPorContactado:
      contactos.length === 0
        ? null
        : Math.round((ganancia / contactos.length) * 100) / 100,
  };
}

function recomendar(
  porcentajes: ComparacionDePorcentaje[],
  regla: { porcentajePrincipal: number; porcentajePrueba: number } | undefined,
  minimo: number,
): Pick<ComparacionDeGrupo, 'recomendacion' | 'aviso'> {
  if (!regla) return { recomendacion: null, aviso: null };
  const { porcentajePrincipal: principal, porcentajePrueba: prueba } = regla;
  if (principal === prueba) {
    return {
      recomendacion: null,
      aviso: `En este grupo no se está probando otro porcentaje: todos reciben el ${textoPorcentaje(principal)}.`,
    };
  }
  const candidatos = [principal, prueba].map((p) =>
    porcentajes.find((c) => c.porcentaje === p),
  );
  if (candidatos.some((c) => !c || c.contactados < minimo)) {
    return {
      recomendacion: null,
      aviso:
        `Para recomendar, cada porcentaje (${textoPorcentaje(principal)} y ${textoPorcentaje(prueba)}) ` +
        `tiene que llegar a ${minimo} clientes contactados.`,
    };
  }
  const [conPrincipal, conPrueba] = candidatos as ComparacionDePorcentaje[];
  const gana = (c: ComparacionDePorcentaje) => c.gananciaPorContactado ?? 0;
  const mejor =
    gana(conPrueba) > gana(conPrincipal) ||
    (gana(conPrueba) === gana(conPrincipal) && prueba < principal)
      ? conPrueba
      : conPrincipal;
  const otro = mejor === conPrueba ? conPrincipal : conPrueba;
  const cambia = mejor === conPrueba;
  return {
    recomendacion: {
      porcentaje: mejor.porcentaje,
      cambiaElPrincipal: cambia,
      mensaje:
        `Con el ${textoPorcentaje(mejor.porcentaje)}, cada cliente contactado dejó ` +
        `${formatearMonto(gana(mejor))} de ganancia, contra ${formatearMonto(gana(otro))} con el ` +
        `${textoPorcentaje(otro.porcentaje)}. ` +
        (cambia
          ? `Te recomendamos usar el ${textoPorcentaje(mejor.porcentaje)} como principal.`
          : `Conviene seguir con el ${textoPorcentaje(mejor.porcentaje)} como principal.`),
    },
    aviso: null,
  };
}
