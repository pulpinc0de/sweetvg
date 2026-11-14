/** Campaña de reactivación de clientes (MI-03). */

export type TipoMensajeCampana = "Inactivo" | "SinCompras";

export interface ResumenDeEjecucion {
  id: string;
  fechaEjecucion: string;
  umbralAplicadoDias: number;
  contactados: number;
  reactivados: number;
}

/** Lo que se edita en la pantalla de configuración. */
export interface DatosCampana {
  umbralInactividadDias: number;
  diasSeguimiento: number;
  /** 1 = lunes … 7 = domingo. */
  diaEjecucion: number;
  /** `HH:mm`. */
  horaEjecucion: string;
  plantillaCorreo: string;
  plantillaCorreoSinCompras: string;
  activa: boolean;
}

export interface ConfiguracionCampana extends DatosCampana {
  /** ISO; nula si la campaña está desactivada. */
  proximaEjecucion: string | null;
  variables: { inactivos: string[]; sinCompras: string[] };
  ultimasEjecuciones: ResumenDeEjecucion[];
}

export interface ConfiguracionGuardada extends ConfiguracionCampana {
  mensaje: string;
}

export interface VistaPreviaCorreo {
  asunto: string;
  html: string;
}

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
  fallidos: string[];
  mensaje: string;
}
