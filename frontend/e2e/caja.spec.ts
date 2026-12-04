import { type Page, expect, test } from "@playwright/test";
import { aMonto, campo, confirmar, ingresarAlPanel, visible } from "./ayudas";
import {
  borrarDatosDePrueba,
  crearCuenta,
  fijarStockDeVidriera,
  hayCierreDeHoy,
  stockDeVidriera,
} from "./datos";

/**
 * Anular Venta y Generar Cierre de Caja Diario: una venta anulada devuelve el stock y no cuenta en la
 * caja; lo que entra en un cierre ya no se puede anular. El cierre que hace la prueba se deshace al
 * terminar (los cobros vuelven a quedar pendientes de cerrar).
 */

const PRODUCTO = "Torta Rogel";

let restaurarStock: () => Promise<void>;
test.beforeAll(async () => {
  await borrarDatosDePrueba();
  restaurarStock = await fijarStockDeVidriera(PRODUCTO, 10);
});
test.afterAll(async () => {
  await borrarDatosDePrueba();
  await restaurarStock();
});

/** Registra en el mostrador la venta de una porción y devuelve su número y su precio. */
async function venderUnaPorcion(page: Page, medio: "Efectivo" | "Transferencia") {
  await page.goto("/panel/punto-venta");
  const agregar = page.getByRole("button", { name: new RegExp(`^Agregar ${PRODUCTO} \\(Porción\\) de`) });
  const precio = aMonto(/\$\s*[\d.,]+/.exec((await agregar.getAttribute("aria-label"))!)![0]);
  await agregar.click();
  await visible(page.getByText(medio, { exact: true })).click();
  if (medio === "Efectivo") await campo(page, /^Dinero recibido/).fill("100000");
  await page.getByRole("button", { name: "Finalizar venta" }).click();
  await confirmar(page, "Confirmar venta");
  const comprobante = page.getByLabel(/^Comprobante de la venta N° \d+/);
  await expect(comprobante).toBeVisible();
  const numero = /N° (\d+)/.exec((await comprobante.getAttribute("aria-label"))!)![1];
  return { numero, precio };
}

async function abrirVenta(page: Page, numero: string) {
  await page.goto("/panel/ventas");
  await campo(page, /^Número de venta/).fill(numero);
  await page.getByRole("link", { name: `N° ${numero}`, exact: true }).click();
  await expect(visible(page.getByLabel(`Comprobante de la venta N° ${numero}`))).toBeVisible();
}

/** Lo que muestra la caja del día para un medio de pago. */
async function totalDe(page: Page, medio: "Efectivo" | "Transferencia"): Promise<number> {
  const seccion = page.getByRole("region", { name: "Por medio de pago" });
  await expect(seccion).toBeVisible();
  return aMonto(await seccion.locator("dt", { hasText: new RegExp(`^${medio}$`) }).locator("+ dd").innerText());
}

async function abrirCaja(page: Page) {
  await page.goto("/panel/cierre-caja");
  await expect(page.getByRole("region", { name: "Por medio de pago" })).toBeVisible();
}

test.describe("anulación de ventas y cierre de caja", () => {
  test("la venta anulada devuelve el stock y no entra en el cierre; la cerrada ya no se puede anular", async ({
    page,
  }) => {
    test.skip(await hayCierreDeHoy(), "La caja de hoy ya está cerrada: no se prueba otro cierre encima.");
    const { email } = await crearCuenta({ nombre: "Ada", rol: "Administrador" });
    await ingresarAlPanel(page, email);

    // 1. Cómo está la caja antes de vender.
    await abrirCaja(page);
    const efectivoAntes = await totalDe(page, "Efectivo");
    const transferenciaAntes = await totalDe(page, "Transferencia");

    // 2. Dos ventas: una por transferencia (queda) y otra en efectivo (se va a anular).
    const queda = await venderUnaPorcion(page, "Transferencia");
    const seAnula = await venderUnaPorcion(page, "Efectivo");
    expect(await stockDeVidriera(PRODUCTO)).toBe(8);

    // 3. Anula la segunda: pide confirmar y devuelve el producto a la vidriera.
    await abrirVenta(page, seAnula.numero);
    await page.getByRole("button", { name: "Anular venta" }).click();
    await expect(page.getByRole("dialog", { name: "¿Anular esta venta?" })).toContainText("No se puede deshacer");
    await confirmar(page, "Aceptar anulación");
    await expect(page.getByText("La venta quedó anulada y los productos volvieron a la vidriera.")).toBeVisible();
    expect(await stockDeVidriera(PRODUCTO)).toBe(9);

    // 4. En la caja solo cuenta la que quedó.
    await abrirCaja(page);
    expect(await totalDe(page, "Transferencia")).toBeCloseTo(transferenciaAntes + queda.precio, 2);
    expect(await totalDe(page, "Efectivo")).toBeCloseTo(efectivoAntes, 2);

    // 5. Cierra la caja y descarga el comprobante en PDF.
    await page.getByRole("button", { name: "Confirmar cierre de caja" }).click();
    await expect(page.getByRole("dialog", { name: "¿Confirmar el cierre de caja?" })).toContainText(
      "no se puede modificar",
    );
    await confirmar(page, "Confirmar cierre");
    await expect(page.getByText(/El cierre de caja quedó registrado a las/)).toBeVisible();
    const descarga = page.waitForEvent("download");
    await page.getByRole("link", { name: "Descargar comprobante (PDF)" }).click();
    expect((await descarga).suggestedFilename()).toMatch(/^cierre-de-caja-\d{4}-\d{2}-\d{2}\.pdf$/);

    // 6. La venta que entró en el cierre ya no se puede anular.
    await abrirVenta(page, queda.numero);
    await expect(
      page.getByText("Esta venta pertenece a un cierre de caja ya realizado: no se puede anular."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Anular venta" })).toHaveCount(0);
  });
});
