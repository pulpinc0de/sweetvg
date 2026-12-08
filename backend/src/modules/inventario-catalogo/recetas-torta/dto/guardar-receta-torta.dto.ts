import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, ValidateNested } from 'class-validator';
import { InsumoDeEscalaDto } from '../../gestion-productos/dto/definicion-producto.dto';

/** Los insumos que lleva un kilo de un sabor o un relleno. Sin insumos, se borra la receta. */
export class GuardarRecetaTortaDto {
  @IsArray({ message: 'Mandá la lista de insumos.' })
  @ArrayMaxSize(50, { message: 'Usá hasta 50 insumos.' })
  @ValidateNested({ each: true })
  @Type(() => InsumoDeEscalaDto)
  insumos!: InsumoDeEscalaDto[];
}
