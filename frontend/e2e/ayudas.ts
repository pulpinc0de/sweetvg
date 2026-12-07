import { type Browser, expect, type Locator, type Page } from "@playwright/test";
import { CLAVE } from "./datos";

/**
 * Next.js deja las pantallas anteriores ocultas en la página (para conservar su estado): los campos
 * se buscan siempre entre los que se ven.
 */
export const campo = (page: Page, etiqueta: string | RegExp) =>
  page.getByLabel(etiqueta).filter({ visible: true });

/** Elige una fecha (`AAAA-MM-DD`) en el calendario de un campo de fecha: abre, elige año y mes, y toca el día. */
export async function elegirFecha(page: Page, etiqueta: string | RegExp, fecha: string) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  await campo(page, etiqueta).click();
  const calendario = page.locator('[data-slot="popover-content"]');
  await calendario.getByRole("combobox", { name: "Elegir el año" }).selectOption(String(anio));
  await calendario.getByRole("combobox", { name: "Elegir el mes" }).selectOption(String(mes - 1));
  const nombre = new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(anio, mes - 1, dia)),
  );
  await calendario.getByRole("button", { name: new RegExp(`(^| )${nombre}(,|$)`) }).click();
  await expect(calendario).toBeHidden();
}

/**
 * Antes de guardar, cerrar sesión o enviar una solicitud, la aplicación pide confirmar en un diálogo:
 * se pulsa el botón de confirmación del diálogo (no el de la pantalla, que puede llamarse igual).
 */
export const confirmar = (page: Page, boton: string) =>
  page.getByRole("dialog").getByRole("button", { name: boton, exact: true }).click();

/** Los avisos de la aplicación, sin el anunciador interno de rutas de Next.js. */
export const avisos = (page: Page) =>
  page.locator('[role="alert"]:not(#__next-route-announcer__)').filter({ visible: true });

/** Next.js conserva las pantallas anteriores ocultas: acá se queda solo con lo que se ve. */
export const visible = (lugar: Locator) => lugar.filter({ visible: true });

export async function ingresarAlPanel(page: Page, email: string) {
  await page.goto("/panel/ingresar");
  await campo(page, /^Correo electrónico/).fill(email);
  await campo(page, /^Contraseña/).fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await page.waitForURL(/\/panel$/);
}

export async function ingresarComoCliente(page: Page, email: string, nombre: string) {
  await page.goto("/ingresar");
  await campo(page, /^Correo electrónico/).fill(email);
  await campo(page, /^Contraseña/).fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page.getByText(`Hola, ${nombre}`)).toBeVisible();
}

/** Una persona distinta, con su propio navegador y sus propias cookies. */
export async function enOtraSesion(browser: Browser, baseURL: string | undefined) {
  const contexto = await browser.newContext({ baseURL, locale: "es-AR", timezoneId: "America/Argentina/Buenos_Aires" });
  return { page: await contexto.newPage(), cerrar: () => contexto.close() };
}

/** Elige el primer día y la primera hora que ofrece el selector de retiro. */
export async function elegirPrimerRetiro(page: Page) {
  await campo(page, /^Día y hora de retiro/).click();
  const selector = page.locator('[data-slot="popover-content"]');
  // Los días se llaman "lunes, 2 de noviembre de 2026"; las flechas de mes no.
  const dia = selector.getByRole("button", { name: /\d+ de \w+ de \d{4}/, disabled: false }).first();
  await expect(dia).toBeVisible();
  await dia.click();
  // Al tocar la primera hora, el selector elige su primer minuto libre.
  await selector.getByRole("group", { name: "Horas" }).locator("button:enabled").first().click();
  await selector.getByRole("button", { name: "Listo" }).click();
  await expect(selector).toBeHidden();
}

/** El checkout de MercadoPago es simulado: una página de mentira. */
export const simularMercadoPago = (page: Page) =>
  page.route("https://mercadopago.example/**", (ruta) =>
    ruta.fulfill({ contentType: "text/html", body: "<h1>Checkout de MercadoPago (simulado)</h1>" }),
  );

/** Un monto en pantalla ("$ 12.345,50") como número. */
export const aMonto = (texto: string) => Number(texto.replace(/[^\d,-]/g, "").replace(",", "."));
