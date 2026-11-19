import { expect, test, type Page } from "@playwright/test";
import { avisos, campo, confirmar } from "./ayudas";
import { borrarDatosDePrueba, CLAVE, crearCuenta, vencerSolicitudesDe } from "./datos";

test.beforeEach(borrarDatosDePrueba);
test.afterAll(borrarDatosDePrueba);

async function ingresarComoCliente(page: Page): Promise<string> {
  const { email } = await crearCuenta({ nombre: "Sofia", rol: "Cliente" });
  await page.goto("/ingresar");
  await campo(page, /^Correo electrónico/).fill(email);
  await campo(page, /^Contraseña/).fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page.getByText("Hola, Sofia")).toBeVisible();
  return email;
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

test.describe("solicitar torta personalizada y mesa dulce", () => {
  test("desde la portada se llega a las dos opciones, y quien no tiene sesión pasa por el ingreso", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Solicitar torta personalizada/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Solicitar mesa dulce/ })).toBeVisible();

    await page.getByRole("link", { name: /Solicitar torta personalizada/ }).click();
    await expect(page).toHaveURL(/\/ingresar\?siguiente=%2Fpedir-torta/);
  });

  test("un cliente arma una torta con mesa dulce, ve el precio estimado y envía la solicitud", async ({
    page,
  }) => {
    await ingresarComoCliente(page);
    await page.goto("/");
    await page.getByRole("link", { name: /Solicitar torta personalizada/ }).click();
    await expect(page.getByRole("heading", { name: "Pedí tu torta personalizada" })).toBeVisible();

    await page.getByRole("radio", { name: /Crema/ }).check();
    await page.locator("label").filter({ hasText: /^Redonda$/ }).click();
    await campo(page, /^Peso del piso 1/).selectOption("2");
    await campo(page, /^Sabor del bizcochuelo del piso 1/).selectOption("Chocolate");
    await campo(page, /^Relleno del piso 1/).selectOption({ label: "Dulce de leche" });

    // El servidor calcula el precio y las porciones: 2 kg son 20 porciones.
    const resumen = page.getByRole("region", { name: "Resumen" });
    await expect(resumen.getByText("Precio estimado", { exact: true })).toBeVisible();
    await expect(page.getByText("Porciones estimadas: 20")).toBeVisible();

    // Al sumar mesa dulce cambia la anticipación mínima: hay que volver a elegir el día.
    await page.getByRole("checkbox", { name: /agregar una mesa dulce/ }).check();
    await page
      .getByRole("button", { name: /^Agregar 6 unidades de/ })
      .first()
      .click();
    await expect(resumen.getByText("Subtotal de mesa dulce")).toBeVisible();
    await expect(page.getByText(/torta con mesa dulce se encarga con al menos \d+ días y hasta \d+ días de anticipación/)).toBeVisible();

    await elegirPrimerRetiro(page);
    await page.getByRole("button", { name: "Enviar solicitud" }).click();
    await confirmar(page, "Confirmar y enviar");

    await expect(page).toHaveURL(/\/solicitud\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { name: /^Solicitud N° \d+$/ })).toBeVisible();
    await expect(page.getByText(/Recibimos tu solicitud/)).toBeVisible();
    await expect(page.getByText("Torta con mesa dulce")).toBeVisible();
    await expect(page.getByRole("table", { name: "Pisos de la torta" })).toBeVisible();
    await expect(page.getByRole("table", { name: "Mesa dulce" })).toBeVisible();

    // La solicitud aparece en "Mis pedidos", pendiente y con el monto a confirmar.
    await page.getByRole("link", { name: "Ver mis pedidos" }).click();
    await expect(page).toHaveURL(/\/mis-pedidos$/);
    await expect(page.getByText(/Torta con mesa dulce · N° \d+/)).toBeVisible();
    await expect(page.getByText("A confirmar", { exact: true })).toBeVisible();
    await expect(page.getByText(/En revisión por el negocio/)).toBeVisible();
  });

  test("una mesa dulce sola exige aceptar los términos, y el error del servidor sale junto al campo", async ({
    page,
  }) => {
    await ingresarComoCliente(page);
    await page.goto("/pedir-mesa-dulce");
    await expect(page.getByRole("heading", { name: "Armá tu mesa dulce" })).toBeVisible();

    await page
      .getByRole("button", { name: /^Agregar 6 unidades de/ })
      .first()
      .click();
    await expect(page.getByText(/mesa dulce se encarga con al menos \d+ días y hasta \d+ días de anticipación/)).toBeVisible();
    await elegirPrimerRetiro(page);

    await page.getByRole("button", { name: "Enviar solicitud" }).click();

    await confirmar(page, "Confirmar y enviar");
    await expect(
      page.getByText("Tenés que aceptar los términos y condiciones para enviar la solicitud."),
    ).toBeVisible();

    await page.getByRole("checkbox", { name: /Leí y acepto los términos/ }).check();
    await page.getByRole("button", { name: "Enviar solicitud" }).click();
    await confirmar(page, "Confirmar y enviar");
    await expect(page).toHaveURL(/\/solicitud\/[0-9a-f-]{36}$/);
    await expect(page.getByText("Mesa dulce").first()).toBeVisible();
  });

  test("los errores de validación del servidor se muestran junto a cada campo", async ({
    page,
  }) => {
    await ingresarComoCliente(page);
    await page.goto("/pedir-torta");
    await page.getByRole("radio", { name: /Crema/ }).check();
    await page.locator("label").filter({ hasText: /^Redonda$/ }).click();
    await campo(page, /^Sabor del bizcochuelo del piso 1/).selectOption("Chocolate");
    await campo(page, /^Relleno del piso 1/).selectOption({ label: "Dulce de leche" });
    await elegirPrimerRetiro(page);

    await page.getByRole("button", { name: "Enviar solicitud" }).click();

    await confirmar(page, "Confirmar y enviar");

    await expect(page.getByText("El peso mínimo por piso es de 1 kg.")).toBeVisible();
    await expect(avisos(page).filter({ hasText: "Revisá los campos marcados." })).toBeVisible();
    await expect(page).toHaveURL(/\/pedir-torta$/);
  });

  test("con una solicitud en curso, el servidor no deja enviar otra y lo explica", async ({
    page,
  }) => {
    await ingresarComoCliente(page);
    for (const intento of [1, 2]) {
      await page.goto("/pedir-mesa-dulce");
      await page
        .getByRole("button", { name: /^Agregar 6 unidades de/ })
        .first()
        .click();
      await elegirPrimerRetiro(page);
      await page.getByRole("checkbox", { name: /Leí y acepto los términos/ }).check();
      await page.getByRole("button", { name: "Enviar solicitud" }).click();
      await confirmar(page, "Confirmar y enviar");
      if (intento === 1) await expect(page).toHaveURL(/\/solicitud\//);
    }

    await expect(page.getByText(/Ya tenés un pedido personalizado en curso/)).toBeVisible();
    await expect(page).toHaveURL(/\/pedir-mesa-dulce$/);
  });

  test("una solicitud vencida se reenvía desde Mis Pedidos con los mismos datos, y queda vinculada", async ({
    page,
  }) => {
    const email = await ingresarComoCliente(page);
    await page.goto("/pedir-mesa-dulce");
    await page
      .getByRole("button", { name: /^Agregar 6 unidades de/ })
      .first()
      .click();
    await page
      .getByRole("button", { name: /^Agregar 6 unidades de/ })
      .first()
      .click();
    await elegirPrimerRetiro(page);
    await page.getByRole("checkbox", { name: /Leí y acepto los términos/ }).check();
    await page.getByRole("button", { name: "Enviar solicitud" }).click();
    await confirmar(page, "Confirmar y enviar");
    await expect(page).toHaveURL(/\/solicitud\/[0-9a-f-]{36}$/);
    const urlOriginal = page.url();

    // Pasan los días y el negocio no responde: la solicitud vence.
    await vencerSolicitudesDe(email);
    await page.goto("/mis-pedidos");
    await expect(
      page.getByText(/No pudimos responderla a tiempo\. Podés reenviarla/),
    ).toBeVisible();
    await page.getByRole("link", { name: "Reenviar solicitud" }).click();

    // El formulario sale con los mismos datos: 12 unidades y la fecha y la hora de antes.
    await expect(page.getByRole("heading", { name: "Reenviá tu solicitud" })).toBeVisible();
    await expect(
      page.getByText(/Cargamos los mismos datos de tu solicitud anterior/),
    ).toBeVisible();
    await expect(page.getByLabel(/^Unidades de /).filter({ hasText: "12 u." })).toHaveCount(1);
    const enviar = page.getByRole("button", { name: "Enviar solicitud" });
    await expect(enviar).toBeEnabled();

    await page.getByRole("checkbox", { name: /Leí y acepto los términos/ }).check();
    await enviar.click();
    await confirmar(page, "Confirmar y enviar");
    await expect(page).toHaveURL(/\/solicitud\/[0-9a-f-]{36}$/);
    expect(page.url()).not.toBe(urlOriginal);
    await expect(page.getByText(/Recibimos tu solicitud/)).toBeVisible();

    // La vencida ya no se puede reenviar y lleva a la nueva.
    await page.goto("/mis-pedidos");
    await expect(page.getByText(/Ya la reenviaste: es la solicitud N° \d+/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Reenviar solicitud" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^Ver la solicitud N° \d+/ })).toBeVisible();

    // Intentar reenviarla otra vez desde la dirección lo explica.
    await page.goto(urlOriginal + "/reenviar");
    await expect(page.getByText(/ya fue reenviada/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Ir a Mis Pedidos" })).toBeVisible();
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
    await expect(page.getByRole("button", { name: "Enviar solicitud" })).toBeVisible();
  });
});
