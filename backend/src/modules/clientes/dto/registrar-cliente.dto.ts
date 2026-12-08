import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Recortar } from '../../../common/decorators/recortar.decorator';

/** El teléfono se guarda solo con números, con el código de área. */
export const REGLA_TELEFONO = /^\d{8,15}$/;
export const MENSAJE_REGLA_TELEFONO =
  'Ingresá solo números, entre 8 y 15, incluyendo el código de área.';

/** Alta de un cliente en el local. El teléfono es obligatorio; el correo y la nota, opcionales. */
export class RegistrarClientePresencialDto {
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

  @IsOptional()
  @Recortar()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  /** Por ejemplo "alérgico a las nueces". Solo la ve el personal del negocio. */
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(500)
  notaInterna?: string;

  /**
   * Ya hay un cliente con el mismo nombre y apellido y el operador confirmó que es otra persona.
   * Sin esta confirmación, el servidor no registra a un homónimo.
   */
  @IsOptional()
  @IsBoolean()
  confirmarHomonimo?: boolean;
}
