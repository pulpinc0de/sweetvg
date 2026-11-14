import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

/** Qué se elaboró: la escala de la receta y cuántas veces. */
export class RegistrarProduccionDto {
  @IsUUID()
  productoId!: string;

  @IsUUID()
  escalaId!: string;

  @IsInt({ message: 'Ingresá un número entero.' })
  @Min(1, { message: 'Tiene que ser al menos una tanda.' })
  @Max(1000)
  cantidadEscalas!: number;
}

export class BuscarProductosParaProducirDto {
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(100)
  busqueda?: string;
}

/** Productos terminados que se perdieron sin venderse. */
export class RegistrarMermaDto {
  @IsUUID()
  productoId!: string;

  /** En la unidad base del producto (por ejemplo, porciones). */
  @IsInt({ message: 'Ingresá un número entero.' })
  @Min(1, { message: 'La cantidad tiene que ser mayor a cero.' })
  @Max(100_000)
  cantidad!: number;

  @Recortar()
  @IsString()
  @IsNotEmpty({ message: 'Contá el motivo de la merma.' })
  @MaxLength(200)
  motivo!: string;
}
