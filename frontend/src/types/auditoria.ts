import type { Pagina } from "./empleados";

export interface AccionAuditada {
  id: string;
  fechaHora: string;
  /** Nombre y apellido, o "Sistema" en las acciones automáticas. */
  usuario: string;
  tipo: string;
  tipoEtiqueta: string;
  entidad: string;
  entidadEtiqueta: string;
  registro: string | null;
  /** Cuántos campos cambiaron. */
  campos: number;
}

export interface CampoAuditado {
  campo: string;
  valorAnterior: string | null;
  valorNuevo: string | null;
  /** Contraseña o clave: el servidor no devuelve el valor, solo que cambió. */
  protegido: boolean;
}

export interface DetalleDeAccion extends AccionAuditada {
  direccionIP: string | null;
  detalle: CampoAuditado[];
}

export interface ListadoAuditoria extends Pagina<AccionAuditada> {
  filtros: { desde: string; hasta: string };
}

export interface Opcion {
  valor: string;
  etiqueta: string;
}

export interface OpcionesAuditoria {
  tipos: Opcion[];
  entidades: Opcion[];
  usuarios: Opcion[];
}

/** Vacío = sin filtro (sin fechas, los últimos 30 días). */
export interface FiltrosAuditoria {
  desde: string;
  hasta: string;
  usuarioId: string;
  tipo: string;
  entidad: string;
  registro: string;
  pagina: number;
}
