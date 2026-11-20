import { IsIn } from 'class-validator';
import { NivelCalificacion } from '../../../../inventario-catalogo/proveedores/entities/solicitud-cotizacion.entity';

const NIVELES = Object.values(NivelCalificacion);
const MENSAJE = 'Elegí Bajo, Medio o Alto.';

/** La calificación del Administrador a un encargo: velocidad de despacho, precio y calidad. */
export class CalificarEncargoDto {
  @IsIn(NIVELES, { message: MENSAJE })
  despacho!: NivelCalificacion;

  @IsIn(NIVELES, { message: MENSAJE })
  precio!: NivelCalificacion;

  @IsIn(NIVELES, { message: MENSAJE })
  calidad!: NivelCalificacion;
}
