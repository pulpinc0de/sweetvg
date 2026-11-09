import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class VerificarCorreoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  token!: string;
}
