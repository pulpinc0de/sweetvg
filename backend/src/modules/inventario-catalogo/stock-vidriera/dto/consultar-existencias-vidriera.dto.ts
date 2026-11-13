import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

export class ConsultarExistenciasVidrieraDto {
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(100)
  busqueda?: string;

  @IsOptional()
  @IsIn(['Rojo', 'Verde'])
  semaforo?: 'Rojo' | 'Verde';
}
