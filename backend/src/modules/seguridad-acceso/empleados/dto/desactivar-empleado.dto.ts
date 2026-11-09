import { Equals } from 'class-validator';

export class DesactivarEmpleadoDto {
  /** La baja corta el acceso de inmediato: el Administrador tiene que confirmarla expresamente. */
  @Equals(true, { message: 'Tenés que confirmar la desactivación.' })
  confirmar!: boolean;
}
