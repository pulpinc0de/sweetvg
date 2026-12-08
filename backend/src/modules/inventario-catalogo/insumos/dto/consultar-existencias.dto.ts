import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

/** Semáforo del stock de un insumo frente a su mínimo. */
export const Semaforo = {
  /** Por debajo del mínimo. */
  Rojo: 'Rojo',
  /** Entre el mínimo y un 20 % más: reposición próxima. */
  Amarillo: 'Amarillo',
  /** Más de un 20 % por encima del mínimo. */
  Verde: 'Verde',
  /** Sin mínimo configurado. */
  SinUmbral: 'SinUmbral',
} as const;
export type Semaforo = (typeof Semaforo)[keyof typeof Semaforo];

export class ConsultarExistenciasDto {
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(100)
  busqueda?: string;

  @IsOptional()
  @IsIn(Object.values(Semaforo))
  semaforo?: Semaforo;
}
