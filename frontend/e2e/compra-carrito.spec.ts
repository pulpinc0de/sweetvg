import { expect, test } from "@playwright/test";
import {
  confirmar,
  elegirPrimerRetiro,
  enOtraSesion,
  ingresarAlPanel,
  ingresarComoCliente,
  simularMercadoPago,
  visible,
} from "./ayudas";
import { borrarDatosDePrueba, crearCuenta, fijarStockDeVidriera, stockDeVidriera } from "./datos";
import { correosPara, pagarUltimaOrden } from "./servidor";

/**
 * La compra estándar de punta a punta: carrito, hora de retiro, pago del 100% con billetera virtual
 * (simulada), aviso por correo, retiro en el local e historial.
 */

const PRODUCTO = "Torta Rogel";
const ETIQUETA = `${PRODUCTO}, Porción`;

let restaurarStock: () => Promise<void>;
test.beforeAll(async () => {
  await borrarDatosDePrueba();
  restaurarStock = await fijarStockDeVidriera(PRODUCTO, 10);
});
test.afterAll(async () => {
  await borrarDatosDePrueba();
  await restaurarStock();
});

test.describe("compra de productos de vidriera", () => {
  test("del carrito al pago, el retiro en el local y el historial del cliente", async ({ page, browser, baseURL }) => {
    const { email } = await crearCuenta({ nombre: "Sofia", rol: "Cliente" });
    const empleada = await crearCuenta({ nombre: "Ema", rol: "Empleado" });
    await simularMercadoPago(page);
    await ingresarComoCliente(page, email, "Sofia");

    // 1. Agrega una porción desde la tienda y suma otra en el carrito.
    await page.goto("/vidriera");
    await page.getByRole("button", { name: `Agregar una unidad de ${ETIQUETA}` }).click();
    await page.getByRole("button", { name: `Agregar al carrito: ${ETIQUETA}` }).click();
    await expect(page.getByText("Producto agregado al carrito.")).toBeVisible();
    await page.goto("/carrito");
    await page.getByRole("button", { name: `Agregar una unidad de ${ETIQUETA}` }).click();
    await expect(visible(page.getByText("(2 unidades)"))).toBeVisible();

    // 2. Elige cuándo retira, revisa el resumen y va a pagar.
    await elegirPrimerRetiro(page);
    await page.getByRole("button", { name: "Proceder al pago" }).click();
    const resumen = page.getByRole("dialog", { name: "¿Confirmar compra?" });
    await expect(resumen).toContainText(`2 × ${PRODUCTO}`);
    await expect(resumen).toContainText("No hacemos envíos");
    // La respuesta se lee al pasar: después la página se va a MercadoPago.
    let ventaId = "";
    let numeroVenta = 0;
    await page.route("**/api/compras", async (ruta) => {
      const respuesta = await ruta.fetch();
      if (ruta.request().method() === "POST") ({ ventaId, numeroVenta } = await respuesta.json());
      await ruta.fulfill({ response: respuesta });
    });
    await resumen.getByRole("button", { name: "Confirmar e ir a pagar" }).click();
    await page.waitForURL(/mercadopago\.example/);
    expect(ventaId).not.toBe("");

    // 3. Paga en MercadoPago y vuelve: comprobante, correo, stock descontado y carrito vacío.
    await pagarUltimaOrden();
    await page.goto(`/compra/${ventaId}`);
    await expect(page.getByRole("heading", { name: "¡Tu pago se confirmó!" })).toBeVisible();
    await expect(visible(page.getByText(new RegExp(`Compra N° ${numeroVenta}`))).first()).toBeVisible();
    expect(await stockDeVidriera(PRODUCTO)).toBe(8);
    await expect.poll(async () => (await correosPara(email)).length).toBeGreaterThan(0);
    await page.goto("/carrito");
    await expect(visible(page.getByText("Tu carrito está vacío"))).toBeVisible();

    // 4. En el local, la empleada marca la compra como retirada.
    const panel = await enOtraSesion(browser, baseURL);
    try {
      await ingresarAlPanel(panel.page, empleada.email);
      await panel.page.goto(`/panel/ventas/${ventaId}`);
      await panel.page.getByRole("button", { name: "Marcar como retirada" }).click();
      await confirmar(panel.page, "Sí, la retiró");
      await expect(panel.page.getByText(/La compra quedó como retirada/)).toBeVisible();
    } finally {
      await panel.cerrar();
    }

    // 5. La clienta la ve en su historial, con la fecha en que la retiró.
    await page.goto("/cuenta/historial");
    const compra = visible(page.getByRole("link").filter({ hasText: `N° ${numeroVenta}` }));
    await expect(compra).toContainText("Retirada el");
    await expect(compra).toContainText(PRODUCTO);
  });

  test("si vuelve de MercadoPago sin pagar, el carrito queda como estaba y no se descuenta stock", async ({
    page,
  }) => {
    const { email } = await crearCuenta({ nombre: "Lucia", rol: "Cliente" });
    await simularMercadoPago(page);
    await ingresarComoCliente(page, email, "Lucia");
    const antes = await stockDeVidriera(PRODUCTO);

    await page.goto("/vidriera");
    await page.getByRole("button", { name: `Agregar una unidad de ${ETIQUETA}` }).click();
    await page.getByRole("button", { name: `Agregar al carrito: ${ETIQUETA}` }).click();
    await expect(page.getByText("Producto agregado al carrito.")).toBeVisible();
    await page.goto("/carrito");
    await elegirPrimerRetiro(page);
    await page.getByRole("button", { name: "Proceder al pago" }).click();
    await confirmar(page, "Confirmar e ir a pagar");
    await page.waitForURL(/mercadopago\.example/);

    await page.goto("/carrito");
    await expect(visible(page.getByText("(1 unidad)"))).toBeVisible();
    expect(await stockDeVidriera(PRODUCTO)).toBe(antes);
  });
});
