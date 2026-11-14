import { RegistrarProveedorDto } from './registrar-proveedor.dto';

/**
 * Los datos del proveedor tal como quedan después de editarlos: las mismas reglas que el alta.
 * Contacto y observaciones vacíos se borran.
 */
export class ModificarProveedorDto extends RegistrarProveedorDto {}
