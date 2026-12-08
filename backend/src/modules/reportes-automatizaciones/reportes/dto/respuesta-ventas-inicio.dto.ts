import type { PuntoDeEvolucion } from './respuesta-reporte-ventas.dto';

/** Las ventas recientes para el inicio del panel del Administrador. */
export interface VentasDelInicio {
  desde: string;
  hasta: string;
  total: number;
  cantidad: number;
  /** Lo vendido en el período anterior, de la misma duración. */
  totalAnterior: number;
  /** En porcentaje frente al período anterior; nulo si en ese período no hubo ventas. */
  variacion: number | null;
  /** Un punto por día. */
  evolucion: PuntoDeEvolucion[];
}
