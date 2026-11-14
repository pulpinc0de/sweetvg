import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class QuitarImagenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  ruta!: string;
}
