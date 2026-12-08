import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import {
  MENSAJE_REGLA_CONTRASENA,
  REGLA_CONTRASENA,
} from '../../../../common/utils/contrasena';
import { Coincide } from '../../../../common/validators/coincide.validator';

export class CambiarContrasenaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128, { message: 'La contraseña es demasiado larga.' })
  contrasenaActual!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(REGLA_CONTRASENA, { message: MENSAJE_REGLA_CONTRASENA })
  nuevaContrasena!: string;

  @IsString()
  @IsNotEmpty()
  @Coincide('nuevaContrasena', { message: 'Las contraseñas no coinciden.' })
  confirmacionContrasena!: string;
}
