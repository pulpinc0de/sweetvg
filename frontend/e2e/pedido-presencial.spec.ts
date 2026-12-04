import { expect, test } from "@playwright/test";
import { campo, confirmar, elegirPrimerRetiro, enOtraSesion, ingresarAlPanel, visible } from "./ayudas";
import { agregarStockDePrueba, borrarDatosDePrueba, correo, crearCuenta } from "./datos";

/**
 * Registrar Pedido Personalizado Presencial: la empleada registra al cliente, arma la torta y cobra la
 * seña en el mismo acto. El pedido se guarda solo si la seña se cobra, y de ahí pasa a producción,
 * a los cobros de Ventas y al reporte de capacidad.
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

test.describe("pedido tomado en el local", () => {
  test("se guarda solo al cobrar la seña y aparece en producción, en Ventas y en el reporte de capacidad", async ({
    page,
    browser,
    baseURL,
  }) => {
    const { email } = await crearCuenta({ nombre: "Ema", rol: "Empleado" });
    const admin = await crearCuenta({ nombre: "Ada", rol: "Administrador" });
    await ingresarAlPanel(page, email);

    // 1. La clienta no está registrada: se le crea la ficha en el momento.
    await page.goto("/panel/pedidos/nuevo");
    await page.getByRole("button", { name: "El cliente no está registrado" }).click();
    await campo(page, /^Nombre/).fill("Rocio");
    await campo(page, /^Apellido/).fill("Prueba");
    await campo(page, /^Teléfono celular/).fill("3751999001");
    await campo(page, /^Correo electrónico/).fill(correo("rocio"));
    await page.getByRole("button", { name: "Registrar y continuar" }).click();
    await confirmar(page, "Sí, registrar");

    // 2. Arma la torta; el precio, la seña y el saldo los calcula el servidor.
    await page.getByRole("radio", { name: /Crema/ }).check();
    await page.locator("label").filter({ hasText: /^Redonda$/ }).click();
    await campo(page, /^Peso del piso 1/).selectOption("2");
    await campo(page, /^Sabor del bizcochuelo del piso 1/).selectOption("Chocolate");
    await campo(page, /^Relleno del piso 1/).selectOption({ label: "Dulce de leche" });
    await elegirPrimerRetiro(page);
    await expect(page.getByText(/^Seña \(\d+%\) a cobrar ahora$/)).toBeVisible();

    // 3. Sin elegir cómo paga la seña no se puede guardar.
    const guardar = page.getByRole("button", { name: "Cobrar la seña y guardar el pedido" });
    await expect(guardar).toBeDisabled();

    // 4. Si el efectivo no alcanza, el servidor rechaza y el pedido no se guarda.
    await page.getByText("Efectivo", { exact: true }).click();
    await campo(page, /^Dinero recibido/).fill("1");
    await guardar.click();
    await expect(page.getByRole("dialog", { name: "¿Confirmar pedido?" })).toContainText(
      "La seña no se reintegra",
    );
    await confirmar(page, "Confirmar cobro");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(/no alcanza/).first()).toBeVisible();
    await expect(page.getByText("Comprobante de la seña")).toHaveCount(0);

    // 5. Con el dinero suficiente queda señado, con el vuelto calculado.
    await campo(page, /^Dinero recibido/).fill("100000");
    await guardar.click();
    await confirmar(page, "Confirmar cobro");
    const aviso = page.getByText(/El pedido N° \d+ de Rocio Prueba quedó registrado y señado/);
    await expect(aviso).toBeVisible();
    const numero = /N° (\d+)/.exec(await aviso.innerText())![1];
    await expect(page.getByText("Vuelto", { exact: true })).toBeVisible();
    await expect(page.getByText("Saldo al retirar").first()).toBeVisible();

    // 6. Ya está en la agenda de producción y la seña figura en los cobros de pedidos.
    await page.goto("/panel/produccion");
    const porEmpezar = page.getByRole("region", { name: /Por empezar/ });
    await expect(porEmpezar.getByRole("listitem").filter({ hasText: `Pedido N° ${numero}` })).toBeVisible();

    await page.goto("/panel/ventas");
    await page.getByRole("button", { name: "Cobros de pedidos" }).click();
    await expect(visible(page.getByText("Rocio Prueba")).first()).toBeVisible();

    // 7. La administradora lo ve en el reporte de capacidad de la semana del retiro.
    const panel = await enOtraSesion(browser, baseURL);
    try {
      await ingresarAlPanel(panel.page, admin.email);
      await panel.page.goto("/panel/reportes/pedidos-capacidad");
      const enlace = panel.page.getByRole("link", { name: `Ver el pedido N° ${numero}` });
      const siguiente = panel.page.getByRole("button", { name: "Semana siguiente →" });
      const periodo = panel.page.getByText(/^Semana del /);
      await expect(periodo).toBeVisible();
      // El retiro cae a pocas semanas: se avanza hasta encontrarlo.
      for (let semana = 0; semana < 5 && !(await enlace.isVisible()); semana++) {
        const antes = await periodo.innerText();
        await siguiente.click();
        await expect(periodo).not.toHaveText(antes);
        await expect(panel.page.getByText("Armando el reporte…")).toHaveCount(0);
      }
      await expect(enlace).toBeVisible();
      await expect(panel.page.getByRole("meter", { name: "Ocupación de la semana" })).toBeVisible();
    } finally {
      await panel.cerrar();
    }
  });
});
