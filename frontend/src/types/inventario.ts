export type EstadoRegistro = "Activo" | "Inactivo";

// ---------- Proveedores ----------

export interface ProveedorResumen {
  id: string;
  nombre: string;
  contacto: string | null;
  email: string;
  telefono: string;
  activo: boolean;
}

/**
 * Las restricciones traen el mensaje listo para mostrar cuando una acción no está permitida,
 * o `null` si lo está: las reglas las decide siempre el servidor.
 */
export interface ProveedorFicha extends ProveedorResumen {
  observaciones: string | null;
  insumosPrincipales: { id: string; nombre: string; activo: boolean }[];
  restricciones: {
    modificar: string | null;
    darDeBaja: string | null;
    reactivar: string | null;
  };
}

export interface FiltrosProveedores {
  busqueda: string;
  estado: "" | EstadoRegistro;
  pagina: number;
}

export interface DatosProveedor {
  nombre: string;
  contacto: string;
  email: string;
  telefono: string;
  observaciones: string;
}

// ---------- Insumos ----------

export interface UnidadMedida {
  id: string;
  nombre: string;
  sigla: string;
}

export interface InsumoResumen {
  id: string;
  nombre: string;
  unidad: UnidadMedida;
  esPerecedero: boolean;
  stockMinimo: number | null;
  stockMaximo: number | null;
  proveedorPrincipal: { id: string; nombre: string } | null;
  activo: boolean;
}

export interface InsumoFicha extends InsumoResumen {
  descripcion: string | null;
  restricciones: {
    modificar: string | null;
    configurarUmbrales: string | null;
    darDeBaja: string | null;
    reactivar: string | null;
  };
}

/** La ficha después de reactivar, con un aviso si hubo que quitarle el proveedor principal. */
export interface InsumoReactivado extends InsumoFicha {
  aviso: string | null;
}

export interface FiltrosInsumos {
  busqueda: string;
  estado: "" | EstadoRegistro;
  pagina: number;
}

/** Lo que se envía al registrar o modificar un insumo. */
export interface DatosInsumo {
  nombre: string;
  descripcion: string;
  unidadMedidaId: string;
  esPerecedero: boolean;
  /** `null` le quita el proveedor principal. */
  proveedorPrincipalId: string | null;
  /** Solo en el alta; en la ficha se configuran aparte. */
  stockMinimo?: number;
  stockMaximo?: number;
}

export interface Umbrales {
  stockMinimo: number;
  stockMaximo: number;
}
