export interface UnidadMedidaOpcion {
  id: string;
  nombre: string;
  sigla: string;
}

/** Lo que se muestra de cada insumo en el listado. */
export interface InsumoResumen {
  id: string;
  nombre: string;
  unidad: UnidadMedidaOpcion;
  esPerecedero: boolean;
  stockMinimo: number | null;
  stockMaximo: number | null;
  proveedorPrincipal: { id: string; nombre: string } | null;
  activo: boolean;
}

/**
 * Ficha completa. Las restricciones traen el mensaje listo para mostrar cuando la acción no está
 * permitida (o `null` si lo está): las reglas las decide el servidor.
 */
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
