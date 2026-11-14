import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { TipoOpcionTorta } from '../entities/opcion-torta.entity';

/** Agregar un sabor o un relleno a la lista de la torta personalizada. */
export class CrearOpcionTortaDto {
  @IsIn(Object.values(TipoOpcionTorta), {
    message: 'Elegí si es un sabor o un relleno.',
  })
  tipo!: TipoOpcionTorta;

  @Recortar()
  @IsString({ message: 'Escribí el nombre.' })
  @IsNotEmpty({ message: 'Escribí el nombre.' })
  @MaxLength(60, { message: 'El nombre puede tener hasta 60 caracteres.' })
  nombre!: string;
}

/** Renombrar, desactivar o reactivar una opción. */
export class ModificarOpcionTortaDto {
  @IsOptional()
  @Recortar()
  @IsString({ message: 'Escribí el nombre.' })
  @IsNotEmpty({ message: 'Escribí el nombre.' })
  @MaxLength(60, { message: 'El nombre puede tener hasta 60 caracteres.' })
  nombre?: string;

  @IsOptional()
  @IsBoolean({ message: 'Indicá si la opción está activa.' })
  activo?: boolean;
}

export interface OpcionTortaVista {
  id: string;
  tipo: TipoOpcionTorta;
  nombre: string;
  activo: boolean;
}
