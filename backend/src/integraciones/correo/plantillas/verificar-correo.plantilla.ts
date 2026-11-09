import type { MensajeCorreo } from '../correo.service';

interface DatosVerificacion {
  para: string;
  nombre: string;
  enlace: string;
  minutosDeValidez: number;
}

/** Correo para confirmar que una dirección pertenece a quien se está registrando. */
export function plantillaVerificarCorreo(
  datos: DatosVerificacion,
): MensajeCorreo {
  const { para, nombre, enlace, minutosDeValidez } = datos;
  const aviso = `El enlace sirve una sola vez y vence en ${minutosDeValidez} minutos. Si no fuiste vos, ignorá este correo.`;
  return {
    para,
    asunto: 'Confirmá tu correo en SweetVG',
    texto: `Hola ${nombre}!\n\nPara terminar tu registro, confirmá tu correo desde este enlace:\n${enlace}\n\n${aviso}`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Para terminar tu registro, confirmá tu correo:</p>` +
      `<p><a href="${escaparHtml(enlace)}">Confirmar mi correo</a></p>` +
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
