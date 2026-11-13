import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DIRECCION_DEL_LOCAL } from './plantillas/compra-confirmada.plantilla';

let marco: string | undefined;

/** El marco se lee una sola vez: es un archivo del propio sistema (`plantillas/marco.html`). */
function leerMarco(): string {
  marco ??= readFileSync(join(__dirname, 'plantillas', 'marco.html'), 'utf8');
  return marco;
}

const escaparHtml = (texto: string): string =>
  texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Pone el cuerpo de un correo dentro del marco común (encabezado, cuerpo y pie con la dirección
 * del local). El cuerpo ya viene armado y escapado por su plantilla.
 */
export function aplicarMarco(asunto: string, contenido: string): string {
  // Se reemplaza con una función para que los "$" del contenido no se interpreten.
  return leerMarco()
    .replace(/{{asunto}}/g, () => escaparHtml(asunto))
    .replace(/{{direccion}}/g, () => escaparHtml(DIRECCION_DEL_LOCAL))
    .replace(/{{contenido}}/g, () => contenido);
}
