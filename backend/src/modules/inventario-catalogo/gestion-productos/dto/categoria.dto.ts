import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

/** Nueva categoría del catálogo (tortas, tartas, cajas dulces…). */
export class CrearCategoriaDto {
  @Recortar()
  @IsString({ message: 'Escribí el nombre de la categoría.' })
  @IsNotEmpty({ message: 'Escribí el nombre de la categoría.' })
  @MinLength(2, { message: 'El nombre tiene que tener al menos 2 caracteres.' })
  @MaxLength(100, { message: 'El nombre puede tener hasta 100 caracteres.' })
  nombre!: string;

  @IsOptional()
  @Recortar()
  @IsString({ message: 'La descripción tiene que ser un texto.' })
  @MaxLength(300, {
    message: 'La descripción puede tener hasta 300 caracteres.',
  })
  descripcion?: string;
}

/** Cambiar el nombre o la descripción. Una descripción vacía la borra. */
export class ModificarCategoriaDto {
  @IsOptional()
  @Recortar()
  @IsString({ message: 'Escribí el nombre de la categoría.' })
  @IsNotEmpty({ message: 'Escribí el nombre de la categoría.' })
  @MinLength(2, { message: 'El nombre tiene que tener al menos 2 caracteres.' })
  @MaxLength(100, { message: 'El nombre puede tener hasta 100 caracteres.' })
  nombre?: string;

  @IsOptional()
  @Recortar()
  @IsString({ message: 'La descripción tiene que ser un texto.' })
  @MaxLength(300, {
    message: 'La descripción puede tener hasta 300 caracteres.',
  })
  descripcion?: string;
}
