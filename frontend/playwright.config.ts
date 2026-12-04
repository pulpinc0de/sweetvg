import { defineConfig } from "@playwright/test";

/**
 * Pruebas de punta a punta en un navegador real, contra el sistema completo (frontend, backend y
 * base de datos).
 *
 * Levantan su propia copia del sistema, aparte de la que se usa para trabajar:
 *  - un backend en el puerto 3010, con MercadoPago y el correo simulados (así se puede "pagar" una
 *    seña sin gastar dinero ni mandar correos de verdad);
 *  - un frontend en el puerto 3011, apuntando a ese backend.
 * Usan la misma base de datos del backend; todo lo que crean lleva el prefijo `e2e.` y se borra.
 * Usan el Chrome instalado en la computadora (no descargan ningún navegador).
 */
export default defineConfig({
  testDir: "./e2e",
  // Comparten la misma base de datos: se corren de a una.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  // El informe HTML (playwright-report/) muestra cada prueba con sus pasos y capturas si falló.
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3011",
    channel: "chrome",
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "node -r ts-node/register test/servidor-e2e.ts",
      cwd: "../backend",
      env: { PORT: "3010", TS_NODE_TRANSPILE_ONLY: "true", FRONTEND_URL: "http://localhost:3011" },
      url: "http://localhost:3010/api/test/estado",
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "npx next dev -p 3011",
      env: { BACKEND_URL: "http://localhost:3010", NEXT_DIST_DIR: ".next-e2e" },
      url: "http://localhost:3011",
      reuseExistingServer: true,
      timeout: 180_000,
    },
  ],
});
