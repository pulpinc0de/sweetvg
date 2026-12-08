export type EstadoCliente = "Activo" | "Inactivo";
export type CanalAlta = "Presencial" | "Online";

export interface ClienteResumen {
  id: string;
  nombre: string;
  apellido: string;
  telefono: string | null;
  email: string | null;
  estado: EstadoCliente;
}

/**
 * Las restricciones traen el mensaje listo para mostrar cuando una acción no está permitida,
 * o `null` si lo está: las reglas las decide siempre el servidor.
 */
export interface ClienteFicha extends ClienteResumen {
  notaInterna: string | null;
  /** Fecha `AAAA-MM-DD`. */
  fechaRegistro: string;
  canalAlta: CanalAlta;
  fechaUltimaCompra: string | null;
  tieneCuentaOnline: boolean;
  restricciones: {
    modificar: string | null;
    cambiarEmail: string | null;
    darDeBaja: string | null;
    reactivar: string | null;
  };
}

export type TipoMovimientoCliente = "Pedido" | "CompraOnline" | "VentaMostrador";

export interface MovimientoDeCliente {
  tipo: TipoMovimientoCliente;
  tipoEtiqueta: string;
  id: string;
  numero: number;
  fecha: string;
  descripcion: string;
  montoTotal: number;
  estadoEtiqueta: string;
  productos: { nombre: string; cantidad: number; subtotal: number }[];
}

export interface FiltrosClientes {
  busqueda: string;
  estado: "" | EstadoCliente;
  pagina: number;
}

export interface DatosCliente {
  nombre: string;
  apellido: string;
  telefono: string;
  email: string;
  notaInterna: string;
}
