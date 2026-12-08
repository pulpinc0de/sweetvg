import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class IniciarSesionDto {
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  email!: string;

  /** Solo se pide que no esté vacía: la regla de formato se aplica al crearla, no al ingresar. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(128, { message: 'La contraseña es demasiado larga.' })
  contrasena!: string;
}
