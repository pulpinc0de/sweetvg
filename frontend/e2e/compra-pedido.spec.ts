import { expect, test, type Page } from "@playwright/test";
import { avisos, campo, confirmar } from "./ayudas";
import { borrarDatosDePrueba, CLAVE, crearCuenta } from "./datos";

/**
 * La compra de una torta personalizada o una mesa dulce, hasta el resumen "¿Confirmar compra?".
 * Ninguna prueba llega a pagar: así no se llama a MercadoPago ni quedan pedidos en la base. El pago,
 * el pedido apartado y el límite de pedidos en curso se prueban en la integración de la API.
 */

test.beforeEach(borrarDatosDePrueba);
test.afterAll(borrarDatosDePrueba);

async function ingresarComoCliente(page: Page) {
  const { email } = await crearCuenta({ nombre: "Sofia", rol: "Cliente" });
  await page.goto("/ingresar");
  await campo(page, /^Correo electrónico/).fill(email);
  await campo(page, /^Contraseña/).fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page.getByText("Hola, Sofia")).toBeVisible();
}

/** Elige el primer día y la primera hora que ofrece el calendario. */
async function elegirPrimerRetiro(page: Page) {
  const dia = page
    .getByRole("group", { name: "Día de retiro" })
    // Los casilleros de día se llaman "lunes, 2 de noviembre de 2026"; las flechas de mes no.
    .getByRole("button", { name: /, \d+ de \w+ de \d{4}/, disabled: false })
    .first();
  await expect(dia).toBeVisible();
  await dia.click();
  await page
    .getByRole("group", { name: "Hora de retiro" })
    .locator("button:enabled")
    .first()
    .click();
}

/** Elige la cubierta, la forma y el primer piso. El peso se puede dejar sin elegir. */
async function armarPrimerPiso(page: Page, peso?: string) {
  await page.getByRole("radio", { name: /Crema/ }).check();
  await page.locator("label").filter({ hasText: /^Redonda$/ }).click();
  if (peso) await campo(page, /^Peso del piso 1/).selectOption(peso);
  await campo(page, /^Sabor del bizcochuelo del piso 1/).selectOption("Chocolate");
  await campo(page, /^Relleno del piso 1/).selectOption({ label: "Dulce de leche" });
}

const agregarSeisUnidades = (page: Page) =>
  page.getByRole("button", { name: /^Agregar 6 unidades de/ }).first().click();

const abrirResumen = (page: Page) =>
  page.getByRole("button", { name: "Confirmar compra", exact: true }).click();

/** El resumen muestra lo que se paga ahora y al retirar, el plazo para cancelar y el aviso de la seña. */
async function revisarElPago(page: Page) {
  const resumen = page.getByRole("dialog", { name: "¿Confirmar compra?" });
  await expect(resumen.getByText("Total", { exact: true })).toBeVisible();
  await expect(resumen.getByText(/^Seña \(\d+%\) que pagás ahora$/)).toBeVisible();
  await expect(resumen.getByText("Resto, al retirar")).toBeVisible();
  await expect(resumen.getByText(/^Podés cancelar dentro de .+ desde que pagás la seña/)).toBeVisible();
  await expect(resumen.getByText(/La seña no se devuelve en ningún caso/)).toBeVisible();
  await expect(resumen.getByRole("button", { name: "Confirmar y pagar la seña" })).toBeEnabled();
  return resumen;
}

test.describe("comprar torta personalizada y mesa dulce", () => {
  test("desde la portada se llega a las dos opciones, y quien no tiene sesión pasa por el ingreso", async ({
    page,
  }) => {
    for (const [enlace, destino] of [
      [/Comprar torta personalizada/, /\/ingresar\?siguiente=%2Fpedir-torta/],
      [/Comprar mesa dulce/, /\/ingresar\?siguiente=%2Fpedir-mesa-dulce/],
    ] as const) {
      await page.goto("/");
      // La portada tiene un botón y una tarjeta hacia la misma pantalla: se usa el primero que aparezca.
      await page.getByRole("link", { name: enlace }).first().click();
      await expect(page).toHaveURL(destino);
    }
  });

  test("un cliente arma una torta con mesa dulce, ve el precio y el resumen antes de pagar", async ({
    page,
  }) => {
    const compras: string[] = [];
    page.on("request", (pedido) => {
      if (pedido.method() === "POST" && /\/api\/mis-pedidos$/.test(pedido.url())) {
        compras.push(pedido.url());
      }
    });
    await ingresarComoCliente(page);
    await page.goto("/");
    await page.getByRole("link", { name: /Comprar torta personalizada/ }).first().click();
    await expect(page.getByRole("heading", { name: "Pedí tu torta personalizada" })).toBeVisible();

    await armarPrimerPiso(page, "2");

    // El servidor calcula el precio y las porciones: 2 kg son 20 porciones.
    const precio = page.getByRole("region", { name: "Resumen" });
    await expect(precio.getByText("Total", { exact: true })).toBeVisible();
    await expect(precio.getByText("Seña que pagás al comprar")).toBeVisible();
    await expect(page.getByText("Porciones estimadas: 20")).toBeVisible();

    // Al sumar mesa dulce cambia la anticipación mínima: hay que volver a elegir el día.
    await page.getByRole("checkbox", { name: /agregar una mesa dulce/ }).check();
    await agregarSeisUnidades(page);
    await expect(precio.getByText("Subtotal de mesa dulce")).toBeVisible();
    await expect(
      page.getByText(/torta con mesa dulce se encarga con al menos \d+ días y hasta \d+ días de anticipación/),
    ).toBeVisible();

    // Sin día y hora de retiro no se puede confirmar.
    await expect(page.getByRole("button", { name: "Confirmar compra", exact: true })).toBeDisabled();
    await elegirPrimerRetiro(page);
    await abrirResumen(page);

    const resumen = await revisarElPago(page);
    await expect(resumen.getByText("Torta personalizada con mesa dulce")).toBeVisible();
    await expect(resumen.getByText(/Piso 1: Redonda, 2 kg, Chocolate con Dulce de leche/)).toBeVisible();
    await expect(resumen.getByText(/2 kg en total, unas 20 porciones/)).toBeVisible();
    await expect(resumen.getByRole("region", { name: "Mesa dulce" }).getByText(/^6 × /)).toBeVisible();
    await expect(resumen.getByText(/hs, en el local/)).toBeVisible();

    // "Volver" cierra el resumen sin comprar y deja el pedido como estaba.
    await confirmar(page, "Volver");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/pedir-torta$/);
    await expect(campo(page, /^Peso del piso 1/)).toHaveValue("2");
    expect(compras).toEqual([]);
  });

  test("una mesa dulce sola exige aceptar los términos, y el error del servidor sale junto al campo", async ({
    page,
  }) => {
    await ingresarComoCliente(page);
    await page.goto("/pedir-mesa-dulce");
    await expect(page.getByRole("heading", { name: "Armá tu mesa dulce" })).toBeVisible();

    await agregarSeisUnidades(page);
    await expect(
      page.getByText(/mesa dulce se encarga con al menos \d+ días y hasta \d+ días de anticipación/),
    ).toBeVisible();
    await elegirPrimerRetiro(page);

    // Sin aceptar los términos, el servidor rechaza la compra antes de abrir el cobro.
    await abrirResumen(page);
    await confirmar(page, "Confirmar y pagar la seña");
    await expect(
      page.getByText("Tenés que aceptar los términos y condiciones para comprar la mesa dulce."),
    ).toBeVisible();
    await expect(avisos(page).filter({ hasText: "Revisá los campos marcados." })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/pedir-mesa-dulce$/);

    // Al aceptarlos, el error se va y el resumen queda listo para pagar.
    await page.getByRole("checkbox", { name: /Leí y acepto los términos/ }).check();
    await expect(page.getByText(/Tenés que aceptar los términos/)).toHaveCount(0);
    await abrirResumen(page);
    await revisarElPago(page);
    await confirmar(page, "Volver");
  });

  test("si un piso pesa más que el de abajo, el error del servidor sale junto a su peso", async ({
    page,
  }) => {
    await ingresarComoCliente(page);
    await page.goto("/pedir-torta");
    await armarPrimerPiso(page, "1");
    await page.getByRole("button", { name: "Agregar un piso" }).click();
    await campo(page, /^Peso del piso 2/).selectOption("2");

    await expect(
      page.getByText("El piso 2 no puede pesar más que el piso 1, que va abajo (1 kg)."),
    ).toBeVisible();
    await expect(campo(page, /^Peso del piso 2/)).toHaveAttribute("aria-invalid", "true");

    await campo(page, /^Peso del piso 2/).selectOption("1");
    await expect(page.getByText(/no puede pesar más que el piso 1/)).toHaveCount(0);
  });

  test("con la torta incompleta no hay precio y no se puede pagar", async ({ page }) => {
    await ingresarComoCliente(page);
    await page.goto("/pedir-torta");
    await armarPrimerPiso(page);
    await elegirPrimerRetiro(page);
    await abrirResumen(page);

    const resumen = page.getByRole("dialog", { name: "¿Confirmar compra?" });
    await expect(resumen.getByText(/Todavía no tenemos el precio/)).toBeVisible();
    await expect(resumen.getByRole("button", { name: "Confirmar y pagar la seña" })).toBeDisabled();
  });

  test("un archivo grande que no es una imagen se rechaza con el mensaje del servidor, sin guardar nada", async ({
    page,
  }) => {
    await ingresarComoCliente(page);
    await page.goto("/pedir-torta");
    await expect(page.getByRole("heading", { name: "Cubierta" })).toBeVisible();

    // 900 KB con nombre de imagen, pero el contenido no es una imagen: el servidor lo revisa.
    await page.locator('input[type="file"]').setInputFiles({
      name: "red velvet.png",
      mimeType: "image/png",
      buffer: Buffer.alloc(900 * 1024, 65),
    });

    await expect(
      page.getByText(/red velvet\.png: Solo se aceptan imágenes en formato JPG, PNG o WebP\./),
    ).toBeVisible();
    await expect(page.getByText("0 de 5")).toBeVisible();
  });

  test("el formulario se ve completo en una pantalla de 768 px", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await ingresarComoCliente(page);
    await page.goto("/pedir-torta");
    await expect(page.getByRole("heading", { name: "Cubierta" })).toBeVisible();

    const ancho = await page.evaluate(() => ({
      pagina: document.documentElement.scrollWidth,
      ventana: window.innerWidth,
    }));
    expect(ancho.pagina).toBeLessThanOrEqual(ancho.ventana);
    await expect(page.getByRole("button", { name: "Confirmar compra", exact: true })).toBeVisible();
  });
});
