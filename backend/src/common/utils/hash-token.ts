import { createHash } from 'node:crypto';

/** Hash SHA-256 en hexadecimal. Se usa para guardar tokens sin dejarlos en claro. */
export function hashearToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
