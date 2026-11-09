import { compare, hash } from 'bcrypt';

/** Mínimo 8 caracteres, con al menos una letra y un número. Máximo 72 (límite de bcrypt). */
export const REGLA_CONTRASENA = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;

export const MENSAJE_REGLA_CONTRASENA =
  'La contraseña debe tener al menos 8 caracteres, con al menos una letra y un número.';

const COSTO_BCRYPT = 12;

export function hashearContrasena(contrasena: string): Promise<string> {
  return hash(contrasena, COSTO_BCRYPT);
}

export function contrasenaCoincide(
  contrasena: string,
  hashGuardado: string,
): Promise<boolean> {
  return compare(contrasena, hashGuardado);
}
