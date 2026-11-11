/** Lo que llega de una subida de archivo (solo lo que se usa de multer). */
export interface ArchivoSubido {
  buffer: Buffer;
  size: number;
}

export interface TipoDeImagen {
  tipoContenido: string;
  extension: string;
}

const JPEG: TipoDeImagen = { tipoContenido: 'image/jpeg', extension: 'jpg' };
const PNG: TipoDeImagen = { tipoContenido: 'image/png', extension: 'png' };
const WEBP: TipoDeImagen = { tipoContenido: 'image/webp', extension: 'webp' };

const empiezaCon = (contenido: Buffer, firma: number[], desde = 0): boolean =>
  contenido.length >= desde + firma.length &&
  firma.every((byte, indice) => contenido[desde + indice] === byte);

/**
 * El tipo real de una imagen según su contenido (los primeros bytes), no según el nombre ni el
 * tipo que declara quien la sube: un archivo renombrado a `.png` no pasa. Solo JPG, PNG y WebP.
 */
export function detectarImagen(contenido: Buffer): TipoDeImagen | null {
  if (empiezaCon(contenido, [0xff, 0xd8, 0xff])) return JPEG;
  if (empiezaCon(contenido, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return PNG;
  }
  // WebP: "RIFF" + tamaño de 4 bytes + "WEBP".
  if (
    empiezaCon(contenido, [0x52, 0x49, 0x46, 0x46]) &&
    empiezaCon(contenido, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return WEBP;
  }
  return null;
}
