import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class IniciarSesionGoogleDto {
  /** Token (ID token) que entrega Google al usuario después de autorizar. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  credencial!: string;
}
