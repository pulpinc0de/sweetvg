/** Lo que se muestra de cada proveedor en el listado. */
export interface ProveedorResumen {
  id: string;
  nombre: string;
  contacto: string | null;
  email: string;
  telefono: string;
  activo: boolean;
}

/**
 * Ficha completa. Las restricciones traen el mensaje listo para mostrar cuando la acción no está
 * permitida (o `null` si lo está): las reglas las decide el servidor.
 */
export interface ProveedorFicha extends ProveedorResumen {
  observaciones: string | null;
  /** Insumos que tienen a este proveedor como principal. */
  insumosPrincipales: { id: string; nombre: string; activo: boolean }[];
  restricciones: {
    modificar: string | null;
    darDeBaja: string | null;
    reactivar: string | null;
  };
}
