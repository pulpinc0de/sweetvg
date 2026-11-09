import type { PayloadToken, UsuarioAutenticado } from './usuario-autenticado';

/**
 * Contrato que el módulo de autenticación implementa para decirle al guard si
 * la sesión de un token sigue vigente. Así `common/` no depende de ningún módulo de negocio.
 */
export abstract class ValidadorSesion {
  /** Devuelve el usuario si la sesión está activa y la cuenta habilitada; si no, `null`. */
  abstract validar(
    payload: PayloadToken,
    token: string,
  ): Promise<UsuarioAutenticado | null>;
}
