import { type Browser, type Page, expect, test } from "@playwright/test";
import { avisos, campo, confirmar } from "./ayudas";
import { borrarDatosDePrueba, CLAVE, correo, crearCuenta } from "./datos";

test.beforeEach(borrarDatosDePrueba);
test.afterAll(borrarDatosDePrueba);

async function ingresarAlPanel(
  page: Page,
  email: string,
  { contrasena = CLAVE, esperarEntrada = true } = {},
) {
  await page.goto("/panel/ingresar");
  await campo(page, /^Correo electrónico/).fill(email);
  await campo(page, /^Contraseña/).fill(contrasena);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  // Si el ingreso es correcto, se sale de la pantalla de ingreso; recién ahí hay sesión.
  if (esperarEntrada) await page.waitForURL(/\/panel(\/cambiar-contrasena)?$/);
}

/** Una persona distinta, con su propio navegador y sus propias cookies. */
async function enOtraSesion(browser: Browser) {
  const contexto = await browser.newContext({ locale: "es-AR" });
  return { page: await contexto.newPage(), cerrar: () => contexto.close() };
}

test.describe("acceso al panel", () => {
  test("sin sesión las pantallas internas llevan al ingreso", async ({ page }) => {
    for (const ruta of ["/panel", "/panel/empleados", "/panel/empleados/nuevo", "/panel/cambiar-contrasena"]) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/panel\/ingresar$/);
    }
    await expect(page.getByRole("heading", { name: "Panel interno" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Crear cuenta" })).toHaveCount(0);
  });

  test("un cliente no puede ingresar al panel", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Cliente", rol: "Cliente" });
    await ingresarAlPanel(page, email, { esperarEntrada: false });
    await expect(avisos(page)).toHaveText("Correo o contraseña incorrectos.");
    await expect(page).toHaveURL(/\/panel\/ingresar$/);
  });

  test("con la contraseña provisoria solo se puede cambiarla; después queda habilitado el panel", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Adminuno", rol: "Administrador", primerLogin: true });
    await ingresarAlPanel(page, email);

    await expect(page).toHaveURL(/\/panel\/cambiar-contrasena$/);
    await expect(page.getByText(/Estás usando una contraseña provisoria/)).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Secciones del panel" })).toHaveCount(0);

    // No deja usar el resto del panel mientras no la cambie.
    await page.goto("/panel/empleados");
    await expect(page).toHaveURL(/\/panel\/cambiar-contrasena$/);

    await campo(page, /^Contraseña actual/).fill("Incorrecta1");
    await campo(page, /^Contraseña nueva/).fill("Nueva2026");
    await campo(page, /^Repetí la contraseña nueva/).fill("Nueva2026");
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(page.getByText("La contraseña actual no es correcta.")).toBeVisible();
    await expect(campo(page, /^Contraseña actual/)).toHaveAttribute("aria-invalid", "true");

    await campo(page, /^Contraseña actual/).fill(CLAVE);
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();

    await expect(page).toHaveURL(/\/panel$/);
    await expect(page.getByRole("heading", { name: "Hola, Adminuno" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Usuarios" }).first()).toBeVisible();
  });

  test("un empleado común no ve la sección de usuarios ni puede abrirla", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Comun", rol: "Empleado" });
    await ingresarAlPanel(page, email);

    await expect(page).toHaveURL(/\/panel$/);
    await expect(page.getByRole("heading", { name: "Hola, Comun" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Usuarios" })).toHaveCount(0);

    // Aunque escriba la dirección, el servidor le niega el acceso y la pantalla lo explica.
    await page.goto("/panel/empleados");
    await expect(avisos(page)).toContainText("No tenés permiso para realizar esta acción.");
    await expect(page.getByRole("button", { name: "Intentar de nuevo" })).toHaveCount(0);
  });

  test("cerrar sesión deja afuera del panel", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Adminuno", rol: "Administrador" });
    await ingresarAlPanel(page, email);
    await expect(page).toHaveURL(/\/panel$/);

    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await confirmar(page, "Cerrar sesión");
    // Al cerrar sesión siempre se vuelve al inicio de la tienda.
    await expect(page).toHaveURL("/");
    await page.goto("/panel");
    await expect(page).toHaveURL(/\/panel\/ingresar$/);
  });
});

test.describe("gestión de usuarios", () => {
  test("alta, búsqueda, edición, restablecer contraseña, baja y reactivación", async ({ page, browser }) => {
    const { email: emailAdmin } = await crearCuenta({ nombre: "Adminuno", rol: "Administrador" });
    await ingresarAlPanel(page, emailAdmin);
    await page.getByRole("link", { name: "Usuarios" }).first().click();
    await expect(page.getByRole("heading", { name: "Usuarios", exact: true })).toBeVisible();

    // Alta
    await page.getByRole("link", { name: "Nuevo empleado" }).first().click();
    await campo(page, /^Nombre/).fill("Nueva");
    await campo(page, /^Apellido/).fill("Persona");
    await campo(page, /^Correo electrónico/).fill(correo("nueva"));
    await campo(page, /^Contraseña provisoria/).fill("Provisoria2026");
    await page.getByRole("button", { name: "Guardar cuenta" }).click();
    await expect(page.getByRole("dialog")).toContainText(correo("nueva"));
    await confirmar(page, "Sí, crear cuenta");

    await expect(page.getByRole("heading", { name: "Nueva Persona" })).toBeVisible();
    await expect(page.getByText(/La cuenta se creó/)).toBeVisible();
    await expect(page.getByText("Todavía no cambió su contraseña provisoria.")).toBeVisible();
    const urlDeLaFicha = page.url().replace(/\?.*$/, "");

    // Búsqueda desde el listado
    await page.getByRole("link", { name: "← Volver al listado" }).click();
    await campo(page, "Buscar por nombre, apellido o correo").fill("persona");
    await expect(page.getByRole("link", { name: "Persona, Nueva" })).toBeVisible();
    await campo(page, "Buscar por nombre, apellido o correo").fill("zzzzzz");
    await expect(page.getByText("No se encontraron usuarios")).toBeVisible();
    await campo(page, "Buscar por nombre, apellido o correo").fill("persona");
    await page.getByRole("link", { name: "Persona, Nueva" }).click();
    await expect(page).toHaveURL(urlDeLaFicha);

    // Edición
    await page.getByRole("button", { name: "Editar datos" }).click();
    await campo(page, /^Apellido/).fill("Modificada");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await confirmar(page, "Sí, guardar cambios");
    await expect(page.getByText("Los cambios se guardaron.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Nueva Modificada" })).toBeVisible();

    // Restablecer la contraseña
    await page.getByRole("button", { name: "Restablecer contraseña" }).click();
    await expect(page.getByRole("dialog")).toContainText(correo("nueva"));
    await page.getByRole("button", { name: "Restablecer y enviar" }).click();
    await expect(page.getByText(/Le enviamos una contraseña provisoria a/)).toBeVisible();

    // Baja: cancelar no cambia nada
    await page.getByRole("button", { name: "Desactivar cuenta" }).click();
    await expect(page.getByRole("dialog")).toContainText("Su acceso al sistema será revocado de forma inmediata");
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Activo", { exact: true }).filter({ visible: true })).toBeVisible();

    // Baja: confirmar
    await page.getByRole("button", { name: "Desactivar cuenta" }).click();
    await page.getByRole("button", { name: "Confirmar desactivación" }).click();
    await expect(page.getByText(/La cuenta se desactivó/)).toBeVisible();
    await expect(page.getByText("Desactivado", { exact: true }).filter({ visible: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reactivar cuenta" })).toBeVisible();

    // La persona desactivada ya no puede ingresar (desde su propio navegador).
    const otra = await enOtraSesion(browser);
    try {
      await ingresarAlPanel(otra.page, correo("nueva"), {
        contrasena: "Provisoria2026",
        esperarEntrada: false,
      });
      await expect(avisos(otra.page)).toHaveText("Correo o contraseña incorrectos.");
    } finally {
      await otra.cerrar();
    }

    // Reactivación
    await page.getByRole("button", { name: "Reactivar cuenta" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Reactivar cuenta" }).click();
    await expect(page.getByText(/La cuenta se reactivó/)).toBeVisible();
    await expect(page.getByText("Activo", { exact: true }).filter({ visible: true })).toBeVisible();
  });

  test("un correo repetido se señala junto al campo", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Adminuno", rol: "Administrador" });
    await ingresarAlPanel(page, email);
    await page.goto("/panel/empleados/nuevo");

    await campo(page, /^Nombre/).fill("Otra");
    await campo(page, /^Apellido/).fill("Persona");
    await campo(page, /^Correo electrónico/).fill(email);
    await campo(page, /^Contraseña provisoria/).fill("Provisoria2026");
    await page.getByRole("button", { name: "Guardar cuenta" }).click();
    await confirmar(page, "Sí, crear cuenta");

    await expect(page.getByText("El correo electrónico ya pertenece a otro usuario del sistema.")).toBeVisible();
    await expect(campo(page, /^Correo electrónico/)).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/panel\/empleados\/nuevo$/);
  });

  test("la contraseña provisoria débil se señala junto al campo", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Adminuno", rol: "Administrador" });
    await ingresarAlPanel(page, email);
    await page.goto("/panel/empleados/nuevo");

    await campo(page, /^Nombre/).fill("Otra");
    await campo(page, /^Apellido/).fill("Persona");
    await campo(page, /^Correo electrónico/).fill(correo("otra"));
    await campo(page, /^Contraseña provisoria/).fill("corta");
    await page.getByRole("button", { name: "Guardar cuenta" }).click();
    await confirmar(page, "Sí, crear cuenta");

    await expect(campo(page, /^Contraseña provisoria/)).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(/La contraseña debe tener al menos 8 caracteres/)).toBeVisible();
  });

  test("una ficha que no existe muestra un mensaje claro", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Adminuno", rol: "Administrador" });
    await ingresarAlPanel(page, email);
    await page.goto("/panel/empleados/00000000-0000-4000-8000-000000000000");
    await expect(page.getByText("No encontramos a este usuario")).toBeVisible();
    await expect(page.getByRole("link", { name: /Volver al listado/ })).toBeVisible();
  });

  test("el listado se ve completo en una pantalla de 768 px", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    const { email } = await crearCuenta({ nombre: "Adminuno", rol: "Administrador" });
    await ingresarAlPanel(page, email);
    await page.goto("/panel/empleados");
    await expect(page.getByRole("link", { name: "Prueba, Adminuno" })).toBeVisible();

    const hayDesborde = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hayDesborde).toBe(false);
  });
});
