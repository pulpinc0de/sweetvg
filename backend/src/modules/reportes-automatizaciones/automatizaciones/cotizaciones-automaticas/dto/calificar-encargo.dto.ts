import { IsInt, Max, Min } from 'class-validator';
import {
  ESTRELLAS_MAXIMAS,
  ESTRELLAS_MINIMAS,
} from '../../../../inventario-catalogo/proveedores/calificaciones.calculos';

const MENSAJE = `Elegí de ${ESTRELLAS_MINIMAS} a ${ESTRELLAS_MAXIMAS} estrellas.`;

/**
 * La calificación del Administrador a un encargo: velocidad de despacho, precio y calidad, de 1
 * a 5 estrellas cada uno.
 */
export class CalificarEncargoDto {
  @IsInt({ message: MENSAJE })
  @Min(ESTRELLAS_MINIMAS, { message: MENSAJE })
  @Max(ESTRELLAS_MAXIMAS, { message: MENSAJE })
  despacho!: number;

  @IsInt({ message: MENSAJE })
  @Min(ESTRELLAS_MINIMAS, { message: MENSAJE })
  @Max(ESTRELLAS_MAXIMAS, { message: MENSAJE })
  precio!: number;

  @IsInt({ message: MENSAJE })
  @Min(ESTRELLAS_MINIMAS, { message: MENSAJE })
  @Max(ESTRELLAS_MAXIMAS, { message: MENSAJE })
  calidad!: number;
}
