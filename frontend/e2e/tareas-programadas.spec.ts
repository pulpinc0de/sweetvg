import { type Page, expect, test } from "@playwright/test";
import {
  campo,
  elegirPrimerRetiro,
  ingresarAlPanel,
  ingresarComoCliente,
  simularMercadoPago,
  visible,
} from "./ayudas";
import {
  agregarStockDePrueba,
  borrarCatalogoDePrueba,
  borrarDatosDePrueba,
  crearCuenta,
  crearInsumoConLoteVencido,
  estadosDeLotes,
  fijarConfiguracion,
  hayPedidosRealesConSenaVencida,
  NOMBRE_INSUMO_VENCIDO,
  pedidosDe,
  vencerSenaDe,
} from "./datos";
import { ejecutarTarea, pagarUltimaOrden } from "./servidor";

/**
 * Los procesos automáticos. En el sistema real corren solos cada tantos minutos; acá la prueba los
 * dispara y comprueba el resultado en las pantallas y en la base.
 */

let quitarStock: () => Promise<void>;
let restaurarConfiguracion: () => Promise<void>;
test.beforeAll(async () => {
  await borrarCatalogoDePrueba();
  await borrarDatosDePrueba();
  quitarStock = await agregarStockDePrueba();
  // Para que un lote vencido real no dispare pedidos de cotización desde el backend de pruebas.
  restaurarConfiguracion = await fijarConfiguracion({ cotizacionAutomaticaActiva: false });
});
test.afterAll(async () => {
  await borrarDatosDePrueba();
  await quitarStock();
  await borrarCatalogoDePrueba();
  await restaurarConfiguracion();
});
test.beforeEach(borrarDatosDePrueba);

/** La clienta compra una torta y llega al checkout, sin pagar todavía. */
async function comprarTortaSinPagar(page: Page) {
  await simularMercadoPago(page);
  await page.goto("/pedir-torta");
  await page.getByRole("radio", { name: /Crema/ }).check();
  await page.locator("label").filter({ hasText: /^Redonda$/ }).click();
  await campo(page, /^Peso del piso 1/).selectOption("2");
  await campo(page, /^Sabor del bizcochuelo del piso 1/).selectOption("Chocolate");
  await campo(page, /^Relleno del piso 1/).selectOption({ label: "Dulce de leche" });
  await elegirPrimerRetiro(page);
  await page.getByRole("button", { name: "Confirmar compra", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirmar y pagar la seña" }).click();
  await page.waitForURL(/mercadopago\.example/);
}

const MIS_PEDIDOS = /Torta personalizada · N° \d+/;

test.describe("tareas programadas", () => {
  test("una compra cuya seña no se paga a tiempo se descarta sin dejar rastro", async ({ page }) => {
    test.skip(await hayPedidosRealesConSenaVencida(), "Hay pedidos reales con la seña vencida.");
    const { email, id } = await crearCuenta({ nombre: "Sofia", rol: "Cliente" });
    await ingresarComoCliente(page, email, "Sofia");
    await comprarTortaSinPagar(page);

    // Apartado: existe en la base, pero todavía no figura en Mis pedidos.
    expect(await pedidosDe(id)).toEqual(["PendienteDeSena"]);
    await page.goto("/mis-pedidos");
    await expect(page.getByRole("link", { name: MIS_PEDIDOS })).toHaveCount(0);

    await vencerSenaDe(id);
    await ejecutarTarea("senas-impagas");
    expect(await pedidosDe(id)).toEqual([]);
  });

  test("si la seña se pagó y el aviso no llegó, la tarea la acredita en lugar de descartar el pedido", async ({
    page,
  }) => {
    test.skip(await hayPedidosRealesConSenaVencida(), "Hay pedidos reales con la seña vencida.");
    const { email, id } = await crearCuenta({ nombre: "Sofia", rol: "Cliente" });
    await ingresarComoCliente(page, email, "Sofia");
    await comprarTortaSinPagar(page);
    await pagarUltimaOrden({ sinAviso: true });

    await vencerSenaDe(id);
    await ejecutarTarea("senas-impagas");

    expect(await pedidosDe(id)).toEqual(["Senado"]);
    await page.goto("/mis-pedidos");
    await expect(page.getByRole("link", { name: MIS_PEDIDOS })).toBeVisible();
  });

  test("un lote cuya fecha pasó queda vencido y se avisa en el panel para darlo de baja", async ({ page }) => {
    await crearInsumoConLoteVencido();
    expect(await estadosDeLotes(NOMBRE_INSUMO_VENCIDO)).toEqual(["Vigente"]);

    await ejecutarTarea("lotes-vencidos");
    expect(await estadosDeLotes(NOMBRE_INSUMO_VENCIDO)).toEqual(["Vencido"]);

    const { email } = await crearCuenta({ nombre: "Ema", rol: "Empleado" });
    await ingresarAlPanel(page, email);
    await page.goto("/panel/lotes-por-vencer");
    const fila = visible(page.getByRole("row").filter({ hasText: NOMBRE_INSUMO_VENCIDO }));
    await expect(fila).toContainText("Vencido");
    await expect(fila.getByRole("link", { name: "Dar de baja" })).toBeVisible();
  });
});
