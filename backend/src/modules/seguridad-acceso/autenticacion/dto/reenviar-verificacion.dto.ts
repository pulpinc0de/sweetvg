import { IsEmail, IsNotEmpty, MaxLength } from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

export class ReenviarVerificacionDto {
  @Recortar()
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  email!: string;
}
