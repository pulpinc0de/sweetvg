import { Equals } from 'class-validator';

export class DarDeBajaInsumoDto {
  @Equals(true, { message: 'Tenés que confirmar la baja.' })
  confirmar!: boolean;
}
