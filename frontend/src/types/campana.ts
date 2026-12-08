/** Campaña de reactivación de clientes (MI-03). */

export type TipoMensajeCampana = "Inactivo" | "SinCompras";

/** Los grupos de clientes de la campaña: cada uno recibe su propio descuento. */
export type SegmentoCampana = "SinCompras" | "Ocasional" | "Frecuente";

/** El descuento del cupón de un grupo: el principal y el que se prueba para compararlos. */
export interface ReglaCupon {
  segmento: SegmentoCampana;
  porcentajePrincipal: number;
  porcentajePrueba: number;
}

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
  /** Desde cuántas compras un cliente es frecuente. */
  comprasClienteFrecuente: number;
  /** Cuántos días antes de que venza el cupón se le recuerda. */
  diasRecordatorioCupon: number;
  /** Una por grupo, en el orden: nunca compró, ocasional, frecuente. */
  reglas: ReglaCupon[];
  activa: boolean;
}

export interface ConfiguracionCampana extends Omit<DatosCampana, "reglas"> {
  reglas: (ReglaCupon & { etiqueta: string })[];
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
  ocasionales: number;
  frecuentes: number;
  inactivos: number;
  total: number;
}

export interface ResultadoEjecucion {
  ejecucionId: string;
  fechaEjecucion: string;
  contactados: number;
  sinCompras: number;
  ocasionales: number;
  frecuentes: number;
  inactivos: number;
  fallidos: string[];
  mensaje: string;
}
