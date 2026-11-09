import type { MensajeCorreo } from '../correo.service';

interface DatosCuentaReactivada {
  para: string;
  nombre: string;
  contrasena: string;
}

/** Correo al empleado cuyo acceso fue reactivado, con su nueva contraseña provisoria. */
export function plantillaCuentaReactivada(
  datos: DatosCuentaReactivada,
): MensajeCorreo {
  const { para, nombre, contrasena } = datos;
  const aviso =
    'Tu contraseña anterior ya no sirve. Por seguridad, el sistema te va a pedir que elijas una nueva cuando ingreses.';
  return {
    para,
    asunto: 'Tu acceso a SweetVG fue reactivado',
    texto: `Hola ${nombre}!\n\nEl Administrador reactivó tu acceso a SweetVG. Tu contraseña provisoria es:\n\n${contrasena}\n\n${aviso}`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>El Administrador reactivó tu acceso a SweetVG. Tu contraseña provisoria es:</p>` +
      `<p><strong>${escaparHtml(contrasena)}</strong></p>` +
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
