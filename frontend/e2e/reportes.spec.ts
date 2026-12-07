import { type Page, expect, test } from "@playwright/test";
import { aMonto, campo, confirmar, elegirFecha, ingresarAlPanel, visible } from "./ayudas";
import {
  borrarCatalogoDePrueba,
  borrarDatosDePrueba,
  crearCuenta,
  crearInsumoConLoteVencido,
  fijarStockDeVidriera,
  NOMBRE_INSUMO_VENCIDO,
} from "./datos";

/**
 * Los reportes leen lo que pasa en el resto del sistema: se hace una venta en el mostrador y se
 * comprueba que el reporte de ventas la suma, que rentabilidad muestra el producto y que el reporte
 * de stock marca un insumo sin existencias utilizables.
 */

const PRODUCTO = "Torta Rogel";
const HOY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

let restaurarStock: () => Promise<void>;
test.beforeAll(async () => {
  await borrarCatalogoDePrueba();
  await borrarDatosDePrueba();
  restaurarStock = await fijarStockDeVidriera(PRODUCTO, 10);
});
test.afterAll(async () => {
  await borrarDatosDePrueba();
  await borrarCatalogoDePrueba();
  await restaurarStock();
});

test.beforeEach(borrarDatosDePrueba);

/** Genera el reporte de hoy para el mostrador y devuelve sus indicadores. */
async function ventasDeHoy(page: Page): Promise<{ total: number; cantidad: number }> {
  await page.goto("/panel/reportes/ventas");
  await elegirFecha(page, /^Desde/, HOY);
  await elegirFecha(page, /^Hasta/, HOY);
  await campo(page, /^Canal/).selectOption("Mostrador");
  const respuesta = page.waitForResponse((r) => r.url().includes("/api/reportes/ventas") && r.url().includes("Mostrador"));
  await page.getByRole("button", { name: "Generar reporte" }).click();
  const { resumen } = await (await respuesta).json();
  if (resumen.cantidad === 0) {
    await expect(page.getByText("Sin registros para el período seleccionado.")).toBeVisible();
    return { total: 0, cantidad: 0 };
  }
  const indicador = (titulo: string) => visible(page.locator("dt", { hasText: titulo })).locator("+ dd");
  await expect(page.getByText(/Período: .* · Canal: /)).toContainText("Mostrador");
  return {
    total: aMonto(await indicador("Total recaudado").innerText()),
    cantidad: Number(await indicador("Transacciones").innerText()),
  };
}

test.describe("reportes", () => {
  test("una venta del mostrador aparece en el reporte de ventas y en el de rentabilidad", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Ada", rol: "Administrador" });
    await ingresarAlPanel(page, email);
    const antes = await ventasDeHoy(page);

    await page.goto("/panel/punto-venta");
    const agregar = page.getByRole("button", { name: new RegExp(`^Agregar ${PRODUCTO} \\(Porción\\) de`) });
    const precio = aMonto(/\$\s*[\d.,]+/.exec((await agregar.getAttribute("aria-label"))!)![0]);
    await agregar.click();
    await visible(page.getByText("Transferencia", { exact: true })).click();
    await page.getByRole("button", { name: "Finalizar venta" }).click();
    await confirmar(page, "Confirmar venta");
    await expect(page.getByLabel(/^Comprobante de la venta N° \d+/)).toBeVisible();

    const despues = await ventasDeHoy(page);
    expect(despues.cantidad).toBe(antes.cantidad + 1);
    expect(despues.total).toBeCloseTo(antes.total + precio, 2);

    // Se puede llevar a Excel y a PDF.
    for (const [enlace, extension] of [
      ["Descargar Excel", /\.xlsx$/],
      ["Descargar PDF", /\.pdf$/],
    ] as const) {
      const descarga = page.waitForEvent("download");
      await page.getByRole("link", { name: enlace }).click();
      expect((await descarga).suggestedFilename()).toMatch(extension);
    }

    await page.goto("/panel/reportes/rentabilidad");
    await elegirFecha(page, /^Desde/, HOY);
    await elegirFecha(page, /^Hasta/, HOY);
    await page.getByRole("button", { name: "Generar reporte" }).click();
    await expect(visible(page.getByRole("heading", { name: "Por producto", exact: true }))).toBeVisible();
    await expect(visible(page.locator("summary").filter({ hasText: PRODUCTO }))).toBeVisible();
  });

  test("el reporte de stock marca como agotado un insumo que solo tiene stock vencido", async ({ page }) => {
    await crearInsumoConLoteVencido();
    const { email } = await crearCuenta({ nombre: "Ada", rol: "Administrador" });
    await ingresarAlPanel(page, email);
    await page.goto("/panel/reportes/stock-cotizaciones");
    const fila = visible(page.getByRole("row").filter({ hasText: NOMBRE_INSUMO_VENCIDO }));
    await expect(fila).toContainText("Agotado");
    await expect(visible(page.locator("dt", { hasText: "Agotados" }))).toBeVisible();
  });

  test("el Empleado no puede ver los reportes", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Ema", rol: "Empleado" });
    await ingresarAlPanel(page, email);
    await page.goto("/panel/reportes/ventas");
    await expect(page.getByText(/permiso/i).first()).toBeVisible();
    await expect(page.getByText("Total recaudado")).toHaveCount(0);
  });
});
