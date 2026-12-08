import {
  IsArray,
  ArrayUnique,
  ArrayMaxSize,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

/**
 * Los datos del insumo tal como quedan después de editarlos. La descripción vacía se borra y
 * `proveedorIds` reemplaza la lista de proveedores (vacía, se queda sin ninguno; sin el campo, no
 * cambia). Los umbrales se cambian aparte.
 */
export class ModificarInsumoDto {
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre!: string;

  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(500)
  descripcion?: string;

  @IsUUID()
  unidadMedidaId!: string;

  @IsBoolean()
  esPerecedero!: boolean;

  /** Los proveedores que lo venden: a todos se les pide cotización cuando baja del mínimo. */
  @IsOptional()
  @IsArray({ message: 'Elegí los proveedores de la lista.' })
  @ArrayMaxSize(20, { message: 'Podés elegir hasta 20 proveedores.' })
  @ArrayUnique({ message: 'Cada proveedor puede elegirse una sola vez.' })
  @IsUUID('4', { each: true, message: 'Elegí los proveedores de la lista.' })
  proveedorIds?: string[];
}
