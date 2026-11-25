import { sumarMontos } from '../../../common/utils/dinero';
import { TipoMensajeCampana } from '../automatizaciones/campana-reactivacion/campana.calculos';
import { EstadoClienteCampana } from '../automatizaciones/campana-reactivacion/entities/cliente-campana.entity';
import type { EfectividadCampana } from './dto/respuesta-reporte-campana.dto';

const MS_POR_DIA = 24 * 60 * 60 * 1000;

export const ETIQUETAS_ESTADO_CAMPANA: Record<string, string> = {
  [EstadoClienteCampana.Contactado]: 'En seguimiento',
  [EstadoClienteCampana.Reactivado]: 'Reactivado',
  [EstadoClienteCampana.NoRespondio]: 'No respondió',
};

/** Cómo se llama el resultado según el mensaje que recibió. */
export const ETIQUETAS_TIPO_MENSAJE: Record<string, string> = {
  [TipoMensajeCampana.SinCompras]: 'Primera compra',
  [TipoMensajeCampana.Inactivo]: 'Volvió a comprar',
};

export const ETIQUETAS_TIPO_DESTINATARIO: Record<string, string> = {
  [TipoMensajeCampana.SinCompras]: 'Registrado sin compras',
  [TipoMensajeCampana.Inactivo]: 'Inactivo',
};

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
    tasaReactivacion:
      contactos.length === 0
        ? null
        : Math.round((reactivados / contactos.length) * 1000) / 10,
    ventasAtribuidas: sumarMontos(contactos.map((c) => c.comprasEnPlazo)),
  };
}
