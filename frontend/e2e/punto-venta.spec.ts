import { type Page, expect, test } from "@playwright/test";
import { campo, confirmar, visible } from "./ayudas";
import { borrarDatosDePrueba, CLAVE, crearCuenta, fijarStockDeVidriera, stockDeVidriera } from "./datos";

/**
 * Una venta en el mostrador: la empleada arma la venta, el sistema calcula el total y el vuelto, la
 * registra y descuenta el stock de la vidriera. El sistema no mueve el dinero: solo lo registra.
 */

const PRODUCTO = "Torta Rogel";
const STOCK_INICIAL = 10;

let restaurarStock: () => Promise<void>;
test.beforeAll(async () => {
  restaurarStock = await fijarStockDeVidriera(PRODUCTO, STOCK_INICIAL);
});
test.afterAll(async () => {
  await borrarDatosDePrueba();
  await restaurarStock();
});
test.beforeEach(borrarDatosDePrueba);

async function ingresarAlPanel(page: Page, email: string) {
  await page.goto("/panel/ingresar");
  await campo(page, /^Correo electrónico/).fill(email);
  await campo(page, /^Contraseña/).fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await page.waitForURL(/\/panel$/);
}

const pesos = (monto: number) => monto.toLocaleString("es-AR");
const agregarPorcion = (page: Page) =>
  page.getByRole("button", { name: new RegExp(`^Agregar ${PRODUCTO} \\(Porción\\) de`) });

test.describe("punto de venta", () => {
  test("una venta en efectivo calcula el vuelto, se registra y baja el stock de la vidriera", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Ema", rol: "Empleado" });
    await ingresarAlPanel(page, email);
    await page.goto("/panel/punto-venta");

    // Se agrega la porción de la torta dos veces; el precio lo informa el servidor en el botón.
    const agregar = agregarPorcion(page);
    const precio = Number(/\$\s*([\d.]+)/.exec((await agregar.getAttribute("aria-label"))!)![1].replace(/\./g, ""));
    await agregar.click();
    await page.getByRole("button", { name: `Agregar una unidad de ${PRODUCTO}` }).click();
    const total = precio * 2;
    await expect(visible(page.getByText(pesos(total))).first()).toBeVisible();

    // Efectivo: si lo recibido no alcanza, el servidor avisa; con lo justo más 1.700, calcula el vuelto.
    await page.getByText("Efectivo", { exact: true }).click();
    await campo(page, /^Dinero recibido/).fill(String(total - 100));
    await expect(page.getByText(/Faltan .*100 para cubrir el total/)).toBeVisible();
    await campo(page, /^Dinero recibido/).fill(String(total + 1700));
    await expect(visible(page.getByText("Vuelto", { exact: true })).first()).toBeVisible();
    await expect(visible(page.getByText(new RegExp(`\\$\\s*${pesos(1700).replace(".", "\\.")}$`))).first()).toBeVisible();

    // Antes de registrar se pide confirmar, con el resumen que calculó el servidor.
    await page.getByRole("button", { name: "Finalizar venta" }).click();
    await expect(page.getByRole("dialog", { name: "¿Confirmar venta?" })).toBeVisible();
    await confirmar(page, "Confirmar venta");

    // Queda el comprobante y el stock bajó en 2 porciones.
    const comprobante = page.getByLabel(/^Comprobante de la venta N° \d+/);
    await expect(comprobante).toBeVisible();
    await expect(comprobante.getByText("Vuelto")).toBeVisible();
    expect(await stockDeVidriera(PRODUCTO)).toBe(STOCK_INICIAL - 2);
  });

  test("con menos dinero del total en efectivo, el servidor rechaza la venta y no descuenta el stock", async ({
    page,
  }) => {
    const { email } = await crearCuenta({ nombre: "Ema", rol: "Empleado" });
    await ingresarAlPanel(page, email);
    await page.goto("/panel/punto-venta");
    const stockAntes = await stockDeVidriera(PRODUCTO);
    await agregarPorcion(page).click();
    await page.getByText("Efectivo", { exact: true }).click();
    await campo(page, /^Dinero recibido/).fill("1");
    await expect(page.getByText(/Faltan .* para cubrir el total/)).toBeVisible();
    // Aunque se insista, la decisión es del servidor: no registra la venta.
    await page.getByRole("button", { name: "Finalizar venta" }).click();
    await confirmar(page, "Confirmar venta");
    await expect(page.getByLabel(/^Comprobante de la venta/)).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // El motivo lo explica el servidor, junto al campo del dinero recibido.
    await expect(visible(page.getByText("El dinero recibido no alcanza para cubrir el monto a cobrar.")).first()).toBeVisible();
    expect(await stockDeVidriera(PRODUCTO)).toBe(stockAntes);
  });
});
