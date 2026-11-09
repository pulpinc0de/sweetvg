import type { RespuestaSesion } from './respuesta-sesion.dto';

/**
 * Resultado del registro de un cliente:
 * - Cliente nuevo: `verificacionPendiente` es falso y viene la `sesion` ya iniciada.
 * - Cliente que ya estaba cargado en el local: hay que confirmar el correo antes de entrar.
 */
export interface RespuestaRegistro {
  verificacionPendiente: boolean;
  sesion?: RespuestaSesion;
  mensaje?: string;
}
