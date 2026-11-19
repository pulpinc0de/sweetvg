import { expect, test } from "@playwright/test";
import { avisos, campo, confirmar } from "./ayudas";
import { borrarDatosDePrueba, CLAVE, correo, crearCuenta } from "./datos";

test.beforeEach(borrarDatosDePrueba);
test.afterAll(borrarDatosDePrueba);

test.describe("tienda online", () => {
  test("un cliente nuevo se registra, queda con la sesión iniciada y puede cerrarla", async ({ page }) => {
    await page.goto("/registro");
    await expect(page.getByRole("heading", { name: "Crear cuenta" })).toBeVisible();

    const boton = page.getByRole("button", { name: "Confirmar registro" });
    await expect(boton).toBeDisabled();

    await campo(page, /^Nombre/).fill("Laura");
    await campo(page, /^Apellido/).fill("Pruebas");
    await campo(page, /^Teléfono/).fill("3751999001");
    await campo(page, /^Correo electrónico/).fill(correo("laura"));
    await campo(page, /^Contraseña/).fill(CLAVE);
    await campo(page, /^Repetí la contraseña/).fill(CLAVE);
    await page.getByRole("checkbox").check();
    await expect(boton).toBeEnabled();
    await boton.click();

    // Vuelve a la tienda con la sesión iniciada.
    await expect(page).toHaveURL("/");
    await expect(page.getByText("Hola, Laura")).toBeVisible();

    // La sesión es una cookie que la página no puede leer.
    const cookies = await page.context().cookies();
    const sesion = cookies.find((c) => c.name === "sweetvg_sesion");
    expect(sesion?.httpOnly).toBe(true);
    expect(await page.evaluate(() => document.cookie)).not.toContain("sweetvg_sesion");

    // El cierre de sesión está en "Mi perfil", y pide confirmación.
    await page.getByRole("link", { name: "Mi perfil" }).click();
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await confirmar(page, "Cerrar sesión");
    await expect(page).toHaveURL("/");
    await expect(page.getByText("Hola, Laura").filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Ingresar" }).first()).toBeVisible();
    await page.goto("/cuenta/cambiar-contrasena");
    await expect(page).toHaveURL(/\/ingresar\?siguiente=/);
  });

  test("el registro muestra los errores del servidor junto a cada campo", async ({ page }) => {
    await page.goto("/registro");
    await campo(page, /^Nombre/).fill("Laura");
    await campo(page, /^Apellido/).fill("Pruebas");
    await campo(page, /^Teléfono/).fill("12ab");
    await campo(page, /^Correo electrónico/).fill(correo("laura"));
    await campo(page, /^Contraseña/).fill("corta");
    await campo(page, /^Repetí la contraseña/).fill("corta");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Confirmar registro" }).click();

    await expect(campo(page, /^Teléfono/)).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(/Ingresá solo números, entre 8 y 15/)).toBeVisible();
    await expect(page.getByText(/al menos 8 caracteres, con al menos una letra y un número\.$/).last()).toBeVisible();
    await expect(page).toHaveURL(/\/registro$/);
  });

  test("ingresar con datos incorrectos avisa sin dar pistas y con los correctos entra", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Cliente", rol: "Cliente" });
    await page.goto("/ingresar");

    await campo(page, /^Correo electrónico/).fill(email);
    await campo(page, /^Contraseña/).fill("Incorrecta1");
    await page.getByRole("button", { name: "Ingresar", exact: true }).click();
    await expect(avisos(page)).toHaveText("Correo o contraseña incorrectos.");

    await campo(page, /^Contraseña/).fill(CLAVE);
    await page.getByRole("button", { name: "Ingresar", exact: true }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByText("Hola, Cliente")).toBeVisible();
  });

  test("volver a la página de donde se venía después de ingresar", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Cliente", rol: "Cliente" });
    await page.goto("/cuenta/cambiar-contrasena");
    await expect(page).toHaveURL(/\/ingresar\?siguiente=%2Fcuenta%2Fcambiar-contrasena/);

    await campo(page, /^Correo electrónico/).fill(email);
    await campo(page, /^Contraseña/).fill(CLAVE);
    await page.getByRole("button", { name: "Ingresar", exact: true }).click();
    await expect(page).toHaveURL(/\/cuenta\/cambiar-contrasena$/);
    await expect(page.getByRole("heading", { name: "Cambiar contraseña" })).toBeVisible();
  });

  test("un cliente cambia su contraseña desde su cuenta", async ({ page }) => {
    const { email } = await crearCuenta({ nombre: "Cliente", rol: "Cliente" });
    await page.goto("/ingresar");
    await campo(page, /^Correo electrónico/).fill(email);
    await campo(page, /^Contraseña/).fill(CLAVE);
    await page.getByRole("button", { name: "Ingresar", exact: true }).click();
    await page.getByRole("link", { name: "Mi perfil" }).click();
    await page.getByRole("link", { name: /^Cambiar contraseña/ }).click();

    await campo(page, /^Contraseña actual/).fill("Incorrecta1");
    await campo(page, /^Contraseña nueva/).fill("Nueva2026");
    await campo(page, /^Repetí la contraseña nueva/).fill("Nueva2026");
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(page.getByText("La contraseña actual no es correcta.")).toBeVisible();

    await campo(page, /^Contraseña actual/).fill(CLAVE);
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(page.getByText("Tu contraseña se cambió correctamente.")).toBeVisible();
  });

  test("recuperar la contraseña responde lo mismo exista o no el correo", async ({ page }) => {
    await page.goto("/ingresar");
    await page.getByRole("link", { name: "¿Olvidaste tu contraseña?" }).click();
    await expect(page.getByRole("heading", { name: "Recuperar contraseña" })).toBeVisible();

    await campo(page, /^Correo electrónico/).fill(correo("nadie"));
    await page.getByRole("button", { name: "Enviar enlace de recuperación" }).click();
    await expect(page.getByText("Si el correo está registrado, recibirás un enlace en breve.")).toBeVisible();
  });

  test("un enlace de recuperación inválido ofrece pedir uno nuevo", async ({ page }) => {
    await page.goto("/restablecer-contrasena?token=esto-no-sirve");
    await expect(page.getByText(/El enlace venció o ya fue utilizado/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Pedir un enlace nuevo" })).toBeVisible();
  });

  test("un enlace de confirmación inválido ofrece pedir uno nuevo", async ({ page }) => {
    await page.goto("/verificar-correo?token=esto-no-sirve");
    await expect(page.getByRole("heading", { name: "No pudimos confirmar tu correo" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Enviarme un enlace nuevo" })).toBeVisible();
  });
});
