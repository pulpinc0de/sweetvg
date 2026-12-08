import type { Pagina } from '../../../../common/utils/paginacion';

export interface AccionAuditada {
  id: string;
  /** ISO. */
  fechaHora: string;
  /** Nombre y apellido, o "Sistema" en las acciones automáticas. */
  usuario: string;
  tipo: string;
  tipoEtiqueta: string;
  entidad: string;
  entidadEtiqueta: string;
  /** El identificador del registro afectado; nulo en los eventos sin registro. */
  registro: string | null;
  /** Cuántos campos cambiaron. */
  campos: number;
}

export interface CampoAuditado {
  campo: string;
  valorAnterior: string | null;
  valorNuevo: string | null;
  /** Contraseña o clave: no se muestra el valor, solo que cambió. */
  protegido: boolean;
}

export interface DetalleDeAccion extends AccionAuditada {
  direccionIP: string | null;
  detalle: CampoAuditado[];
}

export interface ListadoAuditoria extends Pagina<AccionAuditada> {
  filtros: { desde: string; hasta: string };
}

export interface OpcionesAuditoria {
  tipos: { valor: string; etiqueta: string }[];
  entidades: { valor: string; etiqueta: string }[];
  usuarios: { valor: string; etiqueta: string }[];
}
