import { compare, hash } from 'bcrypt';
import { randomInt } from 'node:crypto';

/** Mínimo 8 caracteres, con al menos una letra y un número. Máximo 72 (límite de bcrypt). */
export const REGLA_CONTRASENA = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;

export const MENSAJE_REGLA_CONTRASENA =
  'La contraseña debe tener al menos 8 caracteres, con al menos una letra y un número.';

const COSTO_BCRYPT = 12;

export function hashearContrasena(contrasena: string): Promise<string> {
  return hash(contrasena, COSTO_BCRYPT);
}

// Sin caracteres que se confunden al leerlos o copiarlos (0/O, 1/l/I).
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
const NUMEROS = '23456789';

/**
 * Contraseña provisoria aleatoria de 12 caracteres, siempre con letras y números.
 * Usa el generador criptográfico del sistema.
 */
export function generarContrasenaProvisoria(): string {
  const caracteres = [
    LETRAS[randomInt(LETRAS.length)],
    NUMEROS[randomInt(NUMEROS.length)],
  ];
  const todos = LETRAS + NUMEROS;
  while (caracteres.length < 12)
    caracteres.push(todos[randomInt(todos.length)]);
  // Se mezcla para que las posiciones de la letra y el número no sean siempre las mismas.
  for (let i = caracteres.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [caracteres[i], caracteres[j]] = [caracteres[j], caracteres[i]];
  }
  return caracteres.join('');
}

export function contrasenaCoincide(
  contrasena: string,
  hashGuardado: string,
): Promise<boolean> {
  return compare(contrasena, hashGuardado);
}
