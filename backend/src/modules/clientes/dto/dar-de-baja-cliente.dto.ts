import { Equals } from 'class-validator';

export class DarDeBajaClienteDto {
  /** La baja le corta el acceso a la tienda: el Administrador tiene que confirmarla expresamente. */
  @Equals(true, { message: 'Tenés que confirmar la baja.' })
  confirmar!: boolean;
}
