import { detectarImagen } from './solicitudes.imagenes';

const conRelleno = (firma: number[], total = 32) =>
  Buffer.concat([Buffer.from(firma), Buffer.alloc(total - firma.length)]);

describe('detectarImagen', () => {
  it('reconoce un JPG por su contenido', () => {
    expect(detectarImagen(conRelleno([0xff, 0xd8, 0xff, 0xe0]))).toEqual({
      tipoContenido: 'image/jpeg',
      extension: 'jpg',
    });
  });

  it('reconoce un PNG por su contenido', () => {
    const firma = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

    expect(detectarImagen(conRelleno(firma))).toEqual({
      tipoContenido: 'image/png',
      extension: 'png',
    });
  });

  it('reconoce un WebP (RIFF + tamaño + WEBP)', () => {
    const webp = Buffer.concat([
      Buffer.from('RIFF'),
      Buffer.from([0x24, 0x00, 0x00, 0x00]),
      Buffer.from('WEBP'),
      Buffer.alloc(16),
    ]);

    expect(detectarImagen(webp)).toEqual({
      tipoContenido: 'image/webp',
      extension: 'webp',
    });
  });

  it('un RIFF que no es WebP (por ejemplo, un audio WAV) no pasa', () => {
    const wav = Buffer.concat([
      Buffer.from('RIFF'),
      Buffer.from([0x24, 0x00, 0x00, 0x00]),
      Buffer.from('WAVE'),
      Buffer.alloc(16),
    ]);

    expect(detectarImagen(wav)).toBeNull();
  });

  it('un archivo de texto renombrado como imagen no pasa', () => {
    expect(detectarImagen(Buffer.from('<?php echo "hola"; ?>'))).toBeNull();
  });

  it('un GIF no está entre los formatos aceptados', () => {
    expect(detectarImagen(Buffer.from('GIF89a' + 'x'.repeat(20)))).toBeNull();
  });

  it('un archivo vacío o demasiado corto no pasa', () => {
    expect(detectarImagen(Buffer.alloc(0))).toBeNull();
    expect(detectarImagen(Buffer.from([0xff, 0xd8]))).toBeNull();
  });
});
