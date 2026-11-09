import type { MensajeCorreo } from '../correo.service';

interface DatosContrasenaProvisoria {
  para: string;
  nombre: string;
  contrasena: string;
}

/** Correo al empleado con la contraseña provisoria que le asignó el Administrador. */
export function plantillaContrasenaProvisoria(
  datos: DatosContrasenaProvisoria,
): MensajeCorreo {
  const { para, nombre, contrasena } = datos;
  const aviso =
    'Por seguridad, el sistema te va a pedir que la cambies cuando ingreses.';
  return {
    para,
    asunto: 'Tu nueva contraseña provisoria de SweetVG',
    texto: `Hola ${nombre}!\n\nEl Administrador restableció tu contraseña. Tu contraseña provisoria es:\n\n${contrasena}\n\n${aviso}`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>El Administrador restableció tu contraseña. Tu contraseña provisoria es:</p>` +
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
