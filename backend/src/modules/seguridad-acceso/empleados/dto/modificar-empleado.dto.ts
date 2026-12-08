import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { ROLES_DEL_PANEL } from './crear-empleado.dto';
import type { RolDelPanel } from './crear-empleado.dto';

/** Cada dato es opcional, pero si se envía no puede quedar vacío. */
const SiSeEnvia = () => ValidateIf((_objeto, valor) => valor !== undefined);

export class ModificarEmpleadoDto {
  @SiSeEnvia()
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre?: string;

  @SiSeEnvia()
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  apellido?: string;

  @SiSeEnvia()
  @Recortar()
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  email?: string;

  @SiSeEnvia()
  @IsIn(ROLES_DEL_PANEL)
  rol?: RolDelPanel;

  /** Genera una contraseña provisoria nueva y se la envía por correo al empleado. */
  @SiSeEnvia()
  @IsBoolean()
  restablecerContrasena?: boolean;
}
