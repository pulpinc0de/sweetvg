import type { SemanaDeProduccion } from './respuesta-pedido.dto';

export type TipoDeRetiro = 'Pedido' | 'CompraOnline';

/** Algo que un cliente pasa a buscar: un pedido personalizado o una compra online. */
export interface RetiroDelDia {
  tipo: TipoDeRetiro;
  /** Del pedido o de la venta, según el tipo. */
  id: string;
  numero: number;
  cliente: string;
  /** `HH:mm`, en hora de Argentina. */
  hora: string;
  detalle: string;
  estadoEtiqueta: string;
}

export interface DiaDeRetiros {
  /** `AAAA-MM-DD`. */
  fecha: string;
  /** El motivo, si el día cae en un período no laborable. */
  noLaborable: string | null;
  retiros: RetiroDelDia[];
}

/** La agenda del inicio del panel: los retiros de los próximos días y la carga que viene. */
export interface AgendaDelInicio {
  dias: DiaDeRetiros[];
  /** Esta semana y las siguientes, frente a la capacidad semanal. */
  semanas: SemanaDeProduccion[];
  /** A partir de cuántos pedidos en una semana se avisa. */
  umbralAlerta: number;
}
