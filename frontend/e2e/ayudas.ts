import type { Page } from "@playwright/test";

/**
 * Next.js deja las pantallas anteriores ocultas en la página (para conservar su estado): los campos
 * se buscan siempre entre los que se ven.
 */
export const campo = (page: Page, etiqueta: string | RegExp) =>
  page.getByLabel(etiqueta).filter({ visible: true });

/** Los avisos de la aplicación, sin el anunciador interno de rutas de Next.js. */
export const avisos = (page: Page) =>
  page.locator('[role="alert"]:not(#__next-route-announcer__)').filter({ visible: true });
