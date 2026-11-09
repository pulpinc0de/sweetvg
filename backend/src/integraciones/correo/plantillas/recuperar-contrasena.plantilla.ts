import type { MensajeCorreo } from '../correo.service';

interface DatosRecuperacion {
  para: string;
  nombre: string;
  enlace: string;
  minutosDeValidez: number;
}

/** Correo con el enlace para elegir una contraseña nueva. */
export function plantillaRecuperarContrasena(
  datos: DatosRecuperacion,
): MensajeCorreo {
  const { para, nombre, enlace, minutosDeValidez } = datos;
  const aviso = `El enlace sirve una sola vez y vence en ${minutosDeValidez} minutos. Si no pediste cambiar tu contraseña, ignorá este correo: tu clave actual sigue funcionando.`;
  return {
    para,
    asunto: 'Recuperá tu contraseña de SweetVG',
    texto: `Hola ${nombre}!\n\nPara elegir una contraseña nueva, entrá a este enlace:\n${enlace}\n\n${aviso}`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Para elegir una contraseña nueva, entrá al siguiente enlace:</p>` +
      `<p><a href="${escaparHtml(enlace)}">Elegir una contraseña nueva</a></p>` +
      `<p>${aviso}</p>`,
  };
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
