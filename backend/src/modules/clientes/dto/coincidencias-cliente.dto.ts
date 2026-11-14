import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Recortar } from '../../../common/decorators/recortar.decorator';

/** El nombre y el apellido de un cliente que se va a registrar, para buscar homónimos. */
export class CoincidenciasClienteDto {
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
}
