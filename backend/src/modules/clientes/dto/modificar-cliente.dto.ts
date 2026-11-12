import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { Recortar } from '../../../common/decorators/recortar.decorator';
import {
  MENSAJE_REGLA_TELEFONO,
  REGLA_TELEFONO,
} from './registrar-cliente.dto';

/**
 * Los datos del cliente tal como quedan después de editarlos. Nombre, apellido y teléfono son
 * obligatorios; el correo y la nota se pueden dejar vacíos (se borran).
 */
export class ModificarClienteDto {
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre!: string;

  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  apellido!: string;

  @Recortar()
  @IsString()
  @IsNotEmpty()
  @Matches(REGLA_TELEFONO, { message: MENSAJE_REGLA_TELEFONO })
  telefono!: string;

  /** Vacío borra el correo. Solo se puede cambiar si el cliente no tiene cuenta en la tienda. */
  @IsOptional()
  @Recortar()
  @ValidateIf((_objeto, valor) => valor !== '')
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(500)
  notaInterna?: string;
}
