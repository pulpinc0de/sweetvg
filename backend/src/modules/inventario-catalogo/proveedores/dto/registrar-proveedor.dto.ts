import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import {
  MENSAJE_REGLA_TELEFONO,
  REGLA_TELEFONO,
} from '../../../clientes/dto/registrar-cliente.dto';

/** Alta de un proveedor. Nombre, correo y teléfono son obligatorios; contacto y observaciones, no. */
export class RegistrarProveedorDto {
  /** Nombre o razón social. */
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre!: string;

  /** Persona con la que se habla en la empresa. */
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(100)
  contacto?: string;

  @Recortar()
  @IsNotEmpty()
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Recortar()
  @IsString()
  @IsNotEmpty()
  @Matches(REGLA_TELEFONO, { message: MENSAJE_REGLA_TELEFONO })
  telefono!: string;

  /** Comentarios comerciales o la dirección del depósito. */
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(1000)
  observaciones?: string;
}
