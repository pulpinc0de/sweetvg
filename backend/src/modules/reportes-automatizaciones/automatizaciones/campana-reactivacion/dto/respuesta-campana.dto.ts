export interface ResumenDeEjecucion {
  id: string;
  /** ISO. */
  fechaEjecucion: string;
  umbralAplicadoDias: number;
  contactados: number;
  reactivados: number;
}

export interface ConfiguracionCampana {
  umbralInactividadDias: number;
  diasSeguimiento: number;
  /** 1 = lunes … 7 = domingo. */
  diaEjecucion: number;
  /** `HH:mm`. */
  horaEjecucion: string;
  plantillaCorreo: string;
  plantillaCorreoSinCompras: string;
  activa: boolean;
  /** ISO; nula si la campaña está desactivada. */
  proximaEjecucion: string | null;
  /** Las variables que acepta cada mensaje. */
  variables: { inactivos: string[]; sinCompras: string[] };
  ultimasEjecuciones: ResumenDeEjecucion[];
}

export interface ConfiguracionGuardada extends ConfiguracionCampana {
  mensaje: string;
}

export interface VistaPreviaCorreo {
  asunto: string;
  /** El correo completo, con el marco común, para mostrarlo tal como llega. */
  html: string;
}

/** A cuántos clientes se les escribiría si la campaña corriera ahora. */
export interface Destinatarios {
  sinCompras: number;
  inactivos: number;
  total: number;
}

export interface ResultadoEjecucion {
  ejecucionId: string;
  fechaEjecucion: string;
  contactados: number;
  sinCompras: number;
  inactivos: number;
  /** Nombres de los clientes a los que no se pudo enviar el correo. */
  fallidos: string[];
  mensaje: string;
}
