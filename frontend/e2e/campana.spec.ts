import { type Page, expect, test } from "@playwright/test";
import { campo, confirmar, visible } from "./ayudas";
import { borrarDatosDePrueba, CLAVE, crearCuenta, guardarEstadoDeLaCampana } from "./datos";
import { correosPara } from "./servidor";

/**
 * MI-03, campaña de reactivación con cupón. La administradora configura la campaña y la ejecuta: el
 * sistema detecta a los clientes que hace tiempo no compran (o que se registraron y nunca compraron)
 * y les manda un correo con un cupón personal. La clienta lo ve en la tienda al pagar.
 *
 * El umbral de la prueba (1.500 días) es tan alto que solo califica la clienta de la prueba: los
 * clientes reales de la base no reciben nada. Al terminar, la campaña queda como estaba.
 */

let restaurarCampana: () => Promise<void>;
test.beforeAll(async () => {
  restaurarCampana = await guardarEstadoDeLaCampana();
});
test.afterAll(async () => {
  await borrarDatosDePrueba();
  await restaurarCampana();
});
test.beforeEach(borrarDatosDePrueba);

async function ingresarAlPanel(page: Page, email: string) {
  await page.goto("/panel/ingresar");
  await campo(page, /^Correo electrónico/).fill(email);
  await campo(page, /^Contraseña/).fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await page.waitForURL(/\/panel$/);
}

test.describe("campaña de reactivación con cupón", () => {
  test("la administradora configura y ejecuta la campaña: la clienta que nunca compró recibe su cupón y lo ve en la tienda", async ({
    page,
    browser,
    baseURL,
  }) => {
    // Una clienta registrada hace más de cinco años que nunca compró.
    const marta = await crearCuenta({ nombre: "Marta", rol: "Cliente", diasDeAntiguedad: 2000 });
    const admin = await crearCuenta({ nombre: "Ada", rol: "Administrador" });
    await ingresarAlPanel(page, admin.email);

    // 1. Configura la campaña: activa, con un umbral que solo alcanza a esta clienta.
    await page.goto("/panel/campana-reactivacion");
    await expect(visible(page.getByRole("heading", { level: 1, name: "Campaña de reactivación" }))).toBeVisible();
    await campo(page, /^Campaña activa/).check();
    await campo(page, /^Días sin compras para escribirle/).fill("1500");
    await campo(page, /^Para quien hace tiempo no compra/).fill("Hola {nombre_cliente}, hace tiempo que no te vemos por {categoria_favorita}.");
    await campo(page, /^Para quien se registró y nunca compró/).fill("Hola {nombre_cliente}, animate a tu primera compra.");
    await page.getByRole("button", { name: "Guardar configuración" }).click();
    await confirmar(page, "Sí, guardar configuración");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // 2. La ejecuta ahora: antes de enviar, el sistema cuenta a quiénes les va a escribir.
    await page.getByRole("button", { name: "Ejecutar ahora", exact: true }).click();
    const dialogo = page.getByRole("dialog", { name: "¿Ejecutar la campaña ahora?" });
    await expect(dialogo.getByText(/a 1 cliente/)).toBeVisible();
    await expect(dialogo.getByText(/1 que nunca compraron/)).toBeVisible();
    await dialogo.getByRole("button", { name: "Sí, ejecutar" }).click();
    await expect(
      page.getByText("La campaña se ejecutó: se les escribió a 1 cliente, cada uno con su cupón."),
    ).toBeVisible();

    // 3. Le llegó el correo personalizado, con su cupón de un solo uso.
    await expect
      .poll(async () => (await correosPara(marta.email)).length, { message: "el correo con el cupón" })
      .toBeGreaterThan(0);
    const correo = (await correosPara(marta.email))[0];
    expect(correo.texto).toContain("Hola Marta, animate a tu primera compra.");
    const codigo = /Tu cupón: ([A-Z0-9]{8})\./.exec(correo.texto)?.[1];
    expect(codigo).toBeTruthy();

    // 4. La ejecución queda registrada: 1 contactada, todavía ninguna reactivada.
    await page.reload();
    const ejecuciones = page.getByRole("region", { name: "Últimas ejecuciones" });
    const ultima = ejecuciones.getByRole("row").nth(1);
    await expect(ultima).toContainText("1500 días");
    await expect(ultima.getByRole("cell").nth(2)).toHaveText("1");
    await expect(ultima.getByRole("cell").nth(3)).toHaveText("0");

    // 5. La clienta entra a la tienda, arma su carrito y, al pagar, el sistema le ofrece SU cupón.
    const tienda = await browser.newContext({ baseURL, locale: "es-AR", timezoneId: "America/Argentina/Buenos_Aires" });
    try {
      const clienta = await tienda.newPage();
      await clienta.goto("/ingresar");
      await campo(clienta, /^Correo electrónico/).fill(marta.email);
      await campo(clienta, /^Contraseña/).fill(CLAVE);
      await clienta.getByRole("button", { name: "Ingresar", exact: true }).click();
      await expect(clienta.getByText("Hola, Marta")).toBeVisible();

      await clienta.goto("/vidriera");
      await clienta.getByRole("button", { name: /^Agregar una unidad de/ }).first().click();
      await clienta.getByRole("button", { name: /^Agregar al carrito:/ }).first().click();
      await expect(clienta.getByText("Producto agregado al carrito.")).toBeVisible();
      await clienta.goto("/carrito");
      await expect(visible(clienta.getByText(`Tenés un cupón: ${codigo}`))).toBeVisible();
      await expect(visible(clienta.getByText(/Se usa en una sola compra/))).toBeVisible();
    } finally {
      await tienda.close();
    }
  });
});
