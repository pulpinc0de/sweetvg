import { type Browser, type Page, expect, test } from "@playwright/test";
import { avisos, campo, confirmar, visible } from "./ayudas";
import { agregarStockDePrueba, borrarDatosDePrueba, CLAVE, crearCuenta } from "./datos";
import { correosPara, pagarUltimaOrden } from "./servidor";

/**
 * El recorrido central del negocio, como lo vive cada persona en su pantalla: la clienta arma y
 * compra una torta y paga la seña; la empleada ve la orden de producción, la avanza hasta dejarla
 * lista, cobra el saldo en el local y entrega el pedido.
 * MercadoPago es simulado: el checkout es una página de mentira y el "pago" lo dispara la prueba,
 * que le manda al sistema el mismo aviso firmado que mandaría MercadoPago.
 */

let quitarStock: () => Promise<void>;
test.beforeAll(async () => {
  quitarStock = await agregarStockDePrueba();
});
test.afterAll(async () => {
  await borrarDatosDePrueba();
  await quitarStock();
});
test.beforeEach(borrarDatosDePrueba);

/** Una persona distinta, con su propio navegador y sus propias cookies. */
async function enOtraSesion(browser: Browser, baseURL: string | undefined) {
  const contexto = await browser.newContext({ baseURL, locale: "es-AR", timezoneId: "America/Argentina/Buenos_Aires" });
  return { page: await contexto.newPage(), cerrar: () => contexto.close() };
}

async function ingresarComoCliente(page: Page, email: string) {
  await page.goto("/ingresar");
  await campo(page, /^Correo electrónico/).fill(email);
  await campo(page, /^Contraseña/).fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page.getByText("Hola, Sofia")).toBeVisible();
}

async function ingresarAlPanel(page: Page, email: string) {
  await page.goto("/panel/ingresar");
  await campo(page, /^Correo electrónico/).fill(email);
  await campo(page, /^Contraseña/).fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await page.waitForURL(/\/panel$/);
}

/** Elige el primer día y la primera hora que ofrece el calendario. */
async function elegirPrimerRetiro(page: Page) {
  const dia = page
    .getByRole("group", { name: "Día de retiro" })
    .getByRole("button", { name: /, \d+ de \w+ de \d{4}/, disabled: false })
    .first();
  await expect(dia).toBeVisible();
  await dia.click();
  await page.getByRole("group", { name: "Hora de retiro" }).locator("button:enabled").first().click();
}

/**
 * La clienta arma una torta de un piso, confirma la compra y llega al checkout. Devuelve el número
 * del pedido, que se lee en la pantalla del pedido al volver de pagar.
 */
async function comprarTortaYPagarLaSena(page: Page): Promise<string> {
  // El checkout de MercadoPago es simulado: una página de mentira.
  await page.route("https://mercadopago.example/**", (ruta) =>
    ruta.fulfill({ contentType: "text/html", body: "<h1>Checkout de MercadoPago (simulado)</h1>" }),
  );
  await page.goto("/pedir-torta");
  await page.getByRole("radio", { name: /Crema/ }).check();
  await page.locator("label").filter({ hasText: /^Redonda$/ }).click();
  await campo(page, /^Peso del piso 1/).selectOption("2");
  await campo(page, /^Sabor del bizcochuelo del piso 1/).selectOption("Chocolate");
  await campo(page, /^Relleno del piso 1/).selectOption({ label: "Dulce de leche" });
  await elegirPrimerRetiro(page);
  await page.getByRole("button", { name: "Confirmar compra", exact: true }).click();

  const resumen = page.getByRole("dialog", { name: "¿Confirmar compra?" });
  await expect(resumen.getByText(/La seña no se devuelve en ningún caso/)).toBeVisible();
  await resumen.getByRole("button", { name: "Confirmar y pagar la seña" }).click();
  await page.waitForURL(/mercadopago\.example/);
  await expect(page.getByRole("heading", { name: /Checkout de MercadoPago/ })).toBeVisible();

  // La clienta paga en MercadoPago y vuelve al sitio.
  await pagarUltimaOrden();
  await page.goto("/mis-pedidos");
  await page.getByRole("link", { name: /Torta personalizada · N° \d+/ }).first().click();
  const titulo = await page.getByRole("heading", { level: 1, name: /Pedido N° \d+/ }).innerText();
  return /\d+/.exec(titulo)![0];
}

test.describe("el pedido de una torta, de la compra a la entrega", () => {
  test("la seña lo manda a producción y la empleada lo lleva hasta la entrega", async ({ page, browser, baseURL }) => {
    const { email } = await crearCuenta({ nombre: "Sofia", rol: "Cliente" });
    const empleada = await crearCuenta({ nombre: "Ema", rol: "Empleado" });
    await ingresarComoCliente(page, email);

    // 1. La clienta compra, paga la seña y el pedido nace "Señado" en Mis pedidos.
    const numero = await comprarTortaYPagarLaSena(page);
    await expect(visible(page.getByText("Señado", { exact: true }))).toBeVisible();
    await expect(visible(page.getByText("Podés cancelar hasta"))).toBeVisible();
    await expect(visible(page.getByText("Saldo a pagar al retirar"))).toBeVisible();
    const avisoSena = (await correosPara(email)).find((c) => /confirmado/i.test(c.asunto));
    expect(avisoSena?.texto).toContain("la seña abonada no será reintegrada");

    // 2. En el panel, la empleada ve la orden de producción "por empezar".
    const panel = await enOtraSesion(browser, baseURL);
    try {
      await ingresarAlPanel(panel.page, empleada.email);
      await panel.page.goto("/panel/produccion");
      const porEmpezar = panel.page.getByRole("region", { name: /Por empezar/ });
      const tarjeta = porEmpezar.getByRole("listitem").filter({ hasText: `Pedido N° ${numero}` });
      await expect(tarjeta).toBeVisible();

      // 3. Inicia la producción: desde ahora la clienta ya no puede cancelar.
      await tarjeta.getByRole("button", { name: "Iniciar producción" }).click();
      await confirmar(panel.page, "Iniciar producción");
      const enProduccion = panel.page.getByRole("region", { name: /^En producción/ });
      const enCurso = enProduccion.getByRole("listitem").filter({ hasText: `Pedido N° ${numero}` });
      await expect(enCurso).toBeVisible();

      await page.reload();
      await expect(visible(page.getByText("En producción", { exact: true }))).toBeVisible();
      await expect(page.getByRole("button", { name: "Cancelar pedido" })).toHaveCount(0);

      // 4. La marca como lista: a la clienta le llega el aviso con el saldo.
      await enCurso.getByRole("button", { name: "Marcar como listo" }).click();
      await confirmar(panel.page, "Marcar como listo");
      const listos = panel.page.getByRole("region", { name: /Listos para entregar/ });
      const listo = listos.getByRole("listitem").filter({ hasText: `Pedido N° ${numero}` });
      await expect(listo).toBeVisible();
      await expect(listo.getByText("Saldo a cobrar")).toBeVisible();
      expect((await correosPara(email)).some((c) => /listo/i.test(c.asunto))).toBe(true);

      // 5. Al entregar, primero se registra el cobro del saldo en el local (efectivo).
      await listo.getByRole("button", { name: "Confirmar entrega" }).click();
      const cobro = panel.page.getByRole("dialog", { name: "Registrar cobro" });
      await cobro.getByText("Efectivo", { exact: true }).click();
      await campo(panel.page, /^Dinero recibido/).fill("100000");
      await cobro.getByRole("button", { name: /^Registrar cobro de/ }).click();
      await expect(cobro.getByText(/vuelto/i)).toBeVisible();
      await cobro.getByRole("button", { name: "Listo", exact: true }).click();
      await confirmar(panel.page, "Confirmar entrega");
      await expect(listo).toHaveCount(0);
    } finally {
      await panel.cerrar();
    }

    // 6. El pedido entregado sale de Mis pedidos y queda en el historial, con la seña y el saldo.
    await page.goto("/mis-pedidos");
    await expect(page.getByRole("link", { name: new RegExp(`N° ${numero}`) })).toHaveCount(0);
    await page.goto("/cuenta/historial");
    await expect(page.getByText(`N° ${numero}`).first()).toBeVisible();
    await expect(page.getByText("Seña").first()).toBeVisible();
    await expect(page.getByText("Saldo").first()).toBeVisible();
  });

  test("la clienta cancela dentro del plazo: se avisa que la seña no se devuelve y la orden sale de producción", async ({
    page,
    browser,
    baseURL,
  }) => {
    const { email } = await crearCuenta({ nombre: "Sofia", rol: "Cliente" });
    const empleada = await crearCuenta({ nombre: "Ema", rol: "Empleado" });
    await ingresarComoCliente(page, email);
    const numero = await comprarTortaYPagarLaSena(page);

    await page.getByRole("button", { name: "Cancelar pedido" }).click();
    const dialogo = page.getByRole("dialog", { name: "¿Cancelar el pedido?" });
    await expect(dialogo.getByText(/seña.*no.*(reintegr|devuelv)/i)).toBeVisible();
    await dialogo.getByRole("button", { name: "Sí, cancelar el pedido" }).click();
    await expect(visible(page.getByText("Cancelado", { exact: true }))).toBeVisible();
    await expect(avisos(page).filter({ hasText: /no se (reintegra|devuelve)/i })).toBeVisible();

    // La orden desapareció de la agenda de producción.
    const panel = await enOtraSesion(browser, baseURL);
    try {
      await ingresarAlPanel(panel.page, empleada.email);
      await panel.page.goto("/panel/produccion");
      await expect(panel.page.getByText(`Pedido N° ${numero}`)).toHaveCount(0);
    } finally {
      await panel.cerrar();
    }
  });
});
