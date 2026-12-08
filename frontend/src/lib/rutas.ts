/**
 * Destino al que volver después de iniciar sesión (`?siguiente=/cuenta/...`). Solo se aceptan
 * rutas de este mismo sitio: así nadie puede armar un enlace que lleve a otra página.
 */
export function rutaInternaSegura(valor: string | null | undefined, porDefecto = "/"): string {
  if (!valor) return porDefecto;
  const empiezaComoRuta = valor.startsWith("/") && !valor.startsWith("//");
  const traeBarraInvertida = valor.includes("\\");
  const traeEsquema = /^\/*[a-z][a-z0-9+.-]*:/i.test(valor);
  return empiezaComoRuta && !traeBarraInvertida && !traeEsquema ? valor : porDefecto;
}

export const RUTAS = {
  tienda: { inicio: "/", ingresar: "/ingresar", registro: "/registro" },
  panel: { inicio: "/panel", ingresar: "/panel/ingresar", cambiarContrasena: "/panel/cambiar-contrasena" },
} as const;
