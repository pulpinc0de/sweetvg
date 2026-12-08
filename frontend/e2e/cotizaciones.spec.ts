import { type Page, expect, test } from "@playwright/test";
import { campo, confirmar, visible } from "./ayudas";
import {
  borrarCotizacionesDePrueba,
  borrarDatosDePrueba,
  CLAVE,
  crearCuenta,
  crearInsumoConProveedores,
  fijarConfiguracion,
  NOMBRE_INSUMO_DE_PRUEBA,
  PROVEEDORES_DE_PRUEBA,
  rondaDeCotizacionDePrueba,
} from "./datos";
import { correosPara } from "./servidor";

/**
 * MI-02, cotización automática a proveedores. Cuando el stock de un insumo baja de su mínimo, el
 * sistema pide cotización solo: cada proveedor recibe un enlace (sin usuario) para cargar su precio,
 * y la administradora compara y encarga al que ofrece el menor precio.
 */

let restaurarConfiguracion: () => Promise<void>;
test.beforeAll(async () => {
  await borrarCotizacionesDePrueba();
  restaurarConfiguracion = await fijarConfiguracion({
    cotizacionAutomaticaActiva: true,
    encargoAutomaticoActivo: false,
    horasValidezCotizacion: 48,
  });
});
test.afterAll(async () => {
  await borrarCotizacionesDePrueba();
  await borrarDatosDePrueba();
  await restaurarConfiguracion();
});
test.beforeEach(async () => {
  await borrarCotizacionesDePrueba();
  await borrarDatosDePrueba();
});

async function ingresarAlPanel(page: Page, email: string) {
  await page.goto("/panel/ingresar");
  await campo(page, /^Correo electrónico/).fill(email);
  await campo(page, /^Contraseña/).fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await page.waitForURL(/\/panel$/);
}

/** El enlace de cotización que recibió un proveedor por correo. */
async function enlaceDelProveedor(email: string): Promise<string> {
  let enlace = "";
  await expect
    .poll(async () => {
      const correo = (await correosPara(email)).find((c) => c.texto.includes("/cotizacion/"));
      enlace = /\/cotizacion\/[\w-]+/.exec(correo?.texto ?? "")?.[0] ?? "";
      return enlace;
    })
    .not.toBe("");
  return enlace;
}

test.describe("cotización automática a proveedores", () => {
  test("al bajar el stock del mínimo se pide cotización sola, responden los proveedores y la administradora encarga al más barato", async ({
    page,
    browser,
    baseURL,
  }) => {
    const { insumoId } = await crearInsumoConProveedores();
    const { email } = await crearCuenta({ nombre: "Ada", rol: "Administrador" });
    await ingresarAlPanel(page, email);

    // 1. Se consumen 15 kg de los 20: quedan 5, por debajo del mínimo de 10.
    await page.goto(`/panel/insumos/${insumoId}`);
    await page.getByRole("button", { name: "Registrar movimiento" }).click();
    await campo(page, /^Cantidad \(kg\)/).fill("15");
    await page.getByRole("button", { name: "Guardar movimiento" }).click();
    await confirmar(page, "Sí, registrar movimiento");

    // 2. Los dos proveedores reciben su enlace: nadie tuvo que pedir nada.
    const enlaceMolino = await enlaceDelProveedor(PROVEEDORES_DE_PRUEBA.molino.email);
    const enlaceNorte = await enlaceDelProveedor(PROVEEDORES_DE_PRUEBA.norte.email);

    // 3. Cada proveedor entra con su enlace, sin usuario, y carga su precio.
    const responder = async (enlace: string, precio: string) => {
      const contexto = await browser.newContext({ baseURL, locale: "es-AR" });
      const proveedor = await contexto.newPage();
      try {
        await proveedor.goto(enlace);
        await expect(proveedor.getByText(NOMBRE_INSUMO_DE_PRUEBA).first()).toBeVisible();
        await campo(proveedor, new RegExp(`^Precio por kg de ${NOMBRE_INSUMO_DE_PRUEBA}`)).fill(precio);
        await campo(proveedor, new RegExp(`^Cuánto podés entregar de ${NOMBRE_INSUMO_DE_PRUEBA}`)).fill("50");
        await proveedor.getByRole("button", { name: "Enviar la cotización" }).click();
        await expect(proveedor.getByText("¡Gracias! Guardamos tu cotización.")).toBeVisible();
      } finally {
        await contexto.close();
      }
    };
    await responder(enlaceMolino, "1200");
    await responder(enlaceNorte, "1000");

    // 4. Respondieron todos: la cotización se cerró y repartió. Gana el menor precio (Norte).
    const rondaId = await rondaDeCotizacionDePrueba();
    expect(rondaId).not.toBeNull();
    await page.goto(`/panel/cotizaciones/${rondaId}`);
    await expect(visible(page.getByRole("heading", { level: 1, name: /Cotización N° \d+/ }))).toBeVisible();
    const tabla = page.getByRole("region", { name: NOMBRE_INSUMO_DE_PRUEBA });
    const filaNorte = tabla.getByRole("row").filter({ hasText: PROVEEDORES_DE_PRUEBA.norte.nombre });
    const filaMolino = tabla.getByRole("row").filter({ hasText: PROVEEDORES_DE_PRUEBA.molino.nombre });
    await expect(filaNorte).toContainText(/50/);
    await expect(filaNorte.getByRole("cell").last()).toContainText(/\d/);
    await expect(filaMolino.getByRole("cell").last()).toHaveText("—");

    // 5. Encarga: el que ganó recibe el pedido por correo.
    await page.getByRole("button", { name: "Encargar", exact: true }).click();
    const dialogo = page.getByRole("dialog", { name: "¿Encargar a los proveedores que ganaron?" });
    await expect(dialogo.getByText(PROVEEDORES_DE_PRUEBA.norte.nombre)).toBeVisible();
    await expect(dialogo.getByText(PROVEEDORES_DE_PRUEBA.molino.nombre)).toHaveCount(0);
    await dialogo.getByRole("button", { name: "Sí, encargar" }).click();
    await expect(page.getByRole("button", { name: "Encargar", exact: true })).toHaveCount(0);
    await expect
      .poll(async () => (await correosPara(PROVEEDORES_DE_PRUEBA.norte.email)).length)
      .toBeGreaterThanOrEqual(2);
  });
});
