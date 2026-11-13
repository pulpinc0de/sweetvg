import {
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
 * `proveedorPrincipalId: null` le quita el proveedor principal. Los umbrales se cambian aparte.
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

  @IsOptional()
  @IsUUID()
  proveedorPrincipalId?: string | null;
}
