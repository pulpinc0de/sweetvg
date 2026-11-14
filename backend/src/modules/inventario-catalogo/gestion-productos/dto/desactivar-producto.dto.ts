import { Equals } from 'class-validator';

export class DesactivarProductoDto {
  @Equals(true, { message: 'Tenés que confirmar la desactivación.' })
  confirmar!: boolean;
}
