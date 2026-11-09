import {
  Equals,
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import {
  MENSAJE_REGLA_CONTRASENA,
  REGLA_CONTRASENA,
} from '../../../../common/utils/contrasena';
import { Coincide } from '../../../../common/validators/coincide.validator';

export class RegistrarClienteDto {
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
  @Matches(/^\d{8,15}$/, {
    message:
      'Ingresá solo números, entre 8 y 15, incluyendo el código de área.',
  })
  telefono!: string;

  @Recortar()
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  email!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(REGLA_CONTRASENA, { message: MENSAJE_REGLA_CONTRASENA })
  contrasena!: string;

  @IsString()
  @IsNotEmpty()
  @Coincide('contrasena', { message: 'Las contraseñas no coinciden.' })
  confirmacionContrasena!: string;

  @Equals(true, {
    message: 'Tenés que aceptar los términos y la política de privacidad.',
  })
  aceptaTerminos!: boolean;
}
