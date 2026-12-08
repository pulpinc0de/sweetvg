/**
 * Va a otra dirección con una carga completa de la página (no una navegación interna de Next.js):
 * se descarta todo lo que había en memoria, incluidas las pantallas anteriores que Next.js conserva
 * ocultas. Reemplaza la entrada del historial: con "Atrás" no se vuelve a la pantalla anterior.
 */
export function recargarEn(url: string) {
  window.location.replace(url);
}
