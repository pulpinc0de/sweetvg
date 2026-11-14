import { Equals } from 'class-validator';

export class DarDeBajaProveedorDto {
  @Equals(true, { message: 'Tenés que confirmar la baja.' })
  confirmar!: boolean;
}
