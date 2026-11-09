import { IsInt, Max, Min } from 'class-validator';

const MENSAJE_CANTIDAD = 'Ingresá una cantidad mayor a cero.';

export class ModificarCantidadDto {
  /** La cantidad nueva (no la diferencia). Para sacar el producto se usa la baja, no el cero. */
  @IsInt({ message: MENSAJE_CANTIDAD })
  @Min(1, { message: MENSAJE_CANTIDAD })
  @Max(999, { message: 'La cantidad máxima por pedido es 999.' })
  cantidad!: number;
}
