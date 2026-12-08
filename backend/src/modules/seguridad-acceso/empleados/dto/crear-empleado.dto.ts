import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import {
  MENSAJE_REGLA_CONTRASENA,
  REGLA_CONTRASENA,
} from '../../../../common/utils/contrasena';
import { NombreRol } from '../entities/rol.entity';

/** Roles que se pueden asignar a una cuenta del panel interno. */
export const ROLES_DEL_PANEL = [NombreRol.Administrador, NombreRol.Empleado];
export type RolDelPanel = (typeof ROLES_DEL_PANEL)[number];

export class CrearEmpleadoDto {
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

  @Recortar()
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  email!: string;

  @IsIn(ROLES_DEL_PANEL)
  @IsNotEmpty()
  rol!: RolDelPanel;

  /** La comunica el Administrador al empleado; se le pide cambiarla en su primer ingreso. */
  @IsString()
  @IsNotEmpty()
  @Matches(REGLA_CONTRASENA, { message: MENSAJE_REGLA_CONTRASENA })
  contrasenaProvisoria!: string;
}
