import type { CanalAlta, EstadoCliente } from '../entities/cliente.entity';

/** Lo que se muestra de cada cliente en el listado de búsqueda. */
export interface ClienteResumen {
  /** Identificador del cliente (el mismo de su persona). */
  id: string;
  nombre: string;
  apellido: string;
  telefono: string | null;
  email: string | null;
  estado: EstadoCliente;
}

/**
 * Ficha completa. Las restricciones traen el mensaje listo para mostrar cuando la acción no está
 * permitida (o `null` si lo está): las reglas las decide el servidor.
 */
export interface ClienteFicha extends ClienteResumen {
  notaInterna: string | null;
  fechaRegistro: string;
  canalAlta: CanalAlta;
  fechaUltimaCompra: string | null;
  /** Si tiene una cuenta para entrar a la tienda online. */
  tieneCuentaOnline: boolean;
  restricciones: {
    modificar: string | null;
    /** Por qué no se puede cambiar el correo (por ejemplo, porque es su usuario de la tienda). */
    cambiarEmail: string | null;
    darDeBaja: string | null;
    reactivar: string | null;
  };
}

export const TipoMovimientoCliente = {
  Pedido: 'Pedido',
  CompraOnline: 'CompraOnline',
  VentaMostrador: 'VentaMostrador',
} as const;
export type TipoMovimientoCliente =
  (typeof TipoMovimientoCliente)[keyof typeof TipoMovimientoCliente];

/** Una operación del historial del cliente, ya lista para mostrar. */
export interface MovimientoDeCliente {
  tipo: TipoMovimientoCliente;
  tipoEtiqueta: string;
  /** El pedido o la venta. */
  id: string;
  numero: number;
  fecha: Date;
  /** Qué compró o qué encargó, en una línea. */
  descripcion: string;
  montoTotal: number;
  estadoEtiqueta: string;
  /** El desglose de una compra (los pedidos se abren en su propio detalle). */
  productos: { nombre: string; cantidad: number; subtotal: number }[];
}
