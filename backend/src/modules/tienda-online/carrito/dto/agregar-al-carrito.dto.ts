import { IsInt, IsUUID, Max, Min } from 'class-validator';

const MENSAJE_CANTIDAD = 'Ingresá una cantidad mayor a cero.';

export class AgregarAlCarritoDto {
  /** La presentación elegida (por ejemplo, "Entera" o "Porción" de una torta). */
  @IsUUID()
  modalidadId!: string;

  @IsInt({ message: MENSAJE_CANTIDAD })
  @Min(1, { message: MENSAJE_CANTIDAD })
  @Max(999, { message: 'La cantidad máxima por pedido es 999.' })
  cantidad!: number;
}
