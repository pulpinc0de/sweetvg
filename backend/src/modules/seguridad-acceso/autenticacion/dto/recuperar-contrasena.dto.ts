import {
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

export class SolicitarRecuperacionDto {
  @Recortar()
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  email!: string;
}

export class ValidarEnlaceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  token!: string;
}

export class RestablecerContrasenaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  token!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(REGLA_CONTRASENA, { message: MENSAJE_REGLA_CONTRASENA })
  nuevaContrasena!: string;

  @IsString()
  @IsNotEmpty()
  @Coincide('nuevaContrasena', { message: 'Las contraseñas no coinciden.' })
  confirmacionContrasena!: string;
}
