import { type Page, expect, test } from "@playwright/test";
import { aMonto, campo, confirmar, enOtraSesion, ingresarAlPanel, ingresarComoCliente, visible } from "./ayudas";
import { borrarCatalogoDePrueba, borrarDatosDePrueba, crearCuenta, fijarConfiguracion, stockDeVidriera } from "./datos";

/**
 * Inventario y catálogo como una sola historia: se registra un insumo y entra un lote; con él se
 * crea un producto con su receta, que aparece en la tienda; se elabora para la vidriera (y descuenta
 * el insumo), se registra una merma, se actualizan los precios de su categoría y se lo desactiva.
 */

const CATEGORIA = "e2e. Pruebas";
const INSUMO = "e2e. Azucar";
const PRODUCTO = "e2e. Alfajor";

let restaurarConfiguracion: () => Promise<void>;
async function limpiar() {
  await borrarCatalogoDePrueba();
  await borrarDatosDePrueba();
}
test.beforeAll(async () => {
  await limpiar();
  restaurarConfiguracion = await fijarConfiguracion({ cotizacionAutomaticaActiva: false });
});
test.afterAll(async () => {
  await limpiar();
  await restaurarConfiguracion();
});

/** El dato de la ficha del insumo (por ejemplo, "Stock actual"). */
const dato = (page: Page, titulo: string) =>
  visible(page.locator("dt", { hasText: new RegExp(`^${titulo}$`) })).locator("+ dd");

test.describe("inventario y catálogo", () => {
  test("del insumo al producto en la tienda: lote, receta, producción, merma, precios y baja", async ({
    page,
    browser,
    baseURL,
  }) => {
    test.setTimeout(180_000);
    const admin = await crearCuenta({ nombre: "Ada", rol: "Administrador" });
    const clienta = await crearCuenta({ nombre: "Sofia", rol: "Cliente" });
    await ingresarAlPanel(page, admin.email);
    let urlDelInsumo = "";
    let urlDelProducto = "";

    await test.step("registra un insumo y la entrada de un lote", async () => {
      await page.goto("/panel/insumos/nuevo");
      await campo(page, /^Nombre/).fill(INSUMO);
      await campo(page, /^Unidad de medida/).selectOption({ label: "Kilogramo (kg)" });
      await campo(page, /^Stock mínimo/).fill("2");
      await campo(page, /^Stock máximo/).fill("20");
      await page.getByRole("button", { name: "Guardar insumo" }).click();
      await confirmar(page, "Sí, guardar insumo");
      await expect(page.getByText("El insumo se registró.")).toBeVisible();
      urlDelInsumo = new URL(page.url()).pathname;

      await page.getByRole("button", { name: "Registrar entrada de lote" }).click();
      await campo(page, /^Cantidad recibida \(kg\)/).fill("10");
      await campo(page, /^Precio de compra por kg/).fill("2000");
      await page.getByRole("button", { name: "Guardar entrada de lote" }).click();
      await confirmar(page, "Sí, registrar entrada");
      await expect(page.getByText("La entrada de lote se registró.")).toBeVisible();
      await expect(dato(page, "Stock actual")).toContainText("10 kg");
      await expect(dato(page, "Precio vigente")).toContainText("2.000");
    });

    await test.step("crea un producto con receta: el servidor calcula el costo", async () => {
      await page.goto("/panel/productos/nuevo");
      await campo(page, /^Nombre/).first().fill(PRODUCTO);
      await page.getByRole("button", { name: "+ Nueva categoría" }).click();
      const dialogo = page.getByRole("dialog");
      await dialogo.getByLabel(/^Nombre/).fill(CATEGORIA);
      await dialogo.getByRole("button", { name: "Crear categoría" }).click();
      await confirmar(page, "Sí, crear categoría");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(campo(page, /^Categoría/).locator("option:checked")).toHaveText(CATEGORIA);

      await campo(page, /^Unidad base del stock/).fill("unidad");
      await campo(page, /^Nombre/).nth(1).fill("Unidad");
      await campo(page, /^Precio de venta/).fill("1000");
      await campo(page, /^Rinde/).fill("10");
      await campo(page, /^Horas de trabajo/).fill("1");
      await campo(page, /^Insumo/).selectOption({ label: INSUMO });
      await campo(page, /^Cantidad/).fill("2");
      await expect(page.getByRole("region", { name: /^Costos/ }).getByText("Ingredientes")).toBeVisible();

      await page.getByRole("button", { name: "Guardar producto" }).click();
      await confirmar(page, "Sí, guardar producto");
      await page.waitForURL(/\/panel\/productos\/[0-9a-f-]{36}/);
      urlDelProducto = new URL(page.url()).pathname;
    });

    const tienda = await enOtraSesion(browser, baseURL);
    const tarjeta = tienda.page.getByRole("article").filter({ hasText: PRODUCTO });
    try {
      await ingresarComoCliente(tienda.page, clienta.email, "Sofia");

      await test.step("el producto aparece en la tienda, todavía sin stock", async () => {
        await tienda.page.goto("/vidriera");
        await expect(tarjeta).toContainText("1.000");
        await expect(tarjeta).toContainText("Sin stock");
      });

      await test.step("elabora para la vidriera: suma stock y descuenta el insumo", async () => {
        await page.goto("/panel/vidriera");
        const producto = campo(page, /^Producto elaborado/);
        const opcion = producto.locator("option", { hasText: PRODUCTO });
        await producto.selectOption((await opcion.getAttribute("value"))!);
        await page.getByRole("button", { name: "Ver qué se descuenta" }).click();
        await expect(visible(page.getByText(`${INSUMO}:`))).toBeVisible();
        await page.getByRole("button", { name: "Confirmar producción" }).click();
        await confirmar(page, "Registrar producción");
        await expect(page.getByText(/La producción se registró\. Ahora hay 10 unidad/)).toBeVisible();

        await page.goto(urlDelInsumo);
        await expect(dato(page, "Stock actual")).toContainText("8 kg");
        await tienda.page.goto("/vidriera");
        await expect(tarjeta).not.toContainText("Sin stock");
      });

      await test.step("registra una merma con su motivo", async () => {
        await page.goto("/panel/vidriera");
        await page.getByRole("tab", { name: "Registrar merma" }).click();
        const producto = campo(page, /^Producto/);
        const opcion = producto.locator("option", { hasText: PRODUCTO });
        await producto.selectOption((await opcion.getAttribute("value"))!);
        await campo(page, /^Cantidad perdida/).fill("3");
        await campo(page, /^Motivo/).fill("Se cayó la bandeja");
        await page.getByRole("button", { name: "Registrar merma", exact: true }).click();
        await confirmar(page, "Confirmar merma");
        await expect(page.getByText(/La merma se registró\. Ahora hay 7 unidad/)).toBeVisible();
        expect(await stockDeVidriera(PRODUCTO)).toBe(7);
      });

      await test.step("sube un 10% los precios de esa categoría, con vista previa", async () => {
        await page.goto("/panel/productos/actualizar-precios");
        await campo(page, /^Qué productos/).selectOption({ label: `Solo ${CATEGORIA}` });
        await campo(page, /^Porcentaje/).fill("10");
        await page.getByRole("button", { name: "Ver cómo quedan" }).click();
        // Solo cambia el producto de la prueba.
        const filas = page.getByRole("table", { name: "Precios actuales y nuevos" }).locator("tbody tr");
        await expect(filas).toHaveCount(1);
        const nuevo = aMonto(await filas.getByRole("cell").nth(2).innerText());
        expect(nuevo).toBeGreaterThanOrEqual(1100);
        await page.getByRole("button", { name: "Confirmar actualización" }).click();
        await confirmar(page, "Actualizar precios");
        await expect(page.getByText("Se actualizaron 1 precios.")).toBeVisible();
        await tienda.page.goto("/vidriera");
        await expect(tarjeta).toContainText(nuevo.toLocaleString("es-AR"));
      });

      await test.step("lo desactiva: deja de verse en la tienda", async () => {
        await page.goto(urlDelProducto);
        await page.getByRole("button", { name: "Desactivar de la venta" }).click();
        await confirmar(page, "Confirmar desactivación");
        await expect(page.getByText("El producto se desactivó.")).toBeVisible();
        await tienda.page.goto("/vidriera");
        await expect(tienda.page.getByRole("article").first()).toBeVisible();
        await expect(tarjeta).toHaveCount(0);
      });
    } finally {
      await tienda.cerrar();
    }
  });
});
