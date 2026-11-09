import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

export class ConsultarCatalogoDto {
  /** Texto a buscar en el nombre o la descripción. No distingue mayúsculas ni tildes. */
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(100)
  busqueda?: string;

  /** Muestra solo los productos de esta categoría. */
  @IsOptional()
  @IsUUID()
  categoriaId?: string;
}
