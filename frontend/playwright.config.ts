import { defineConfig } from "@playwright/test";

/**
 * Pruebas de punta a punta en un navegador real, contra el backend y el frontend en marcha.
 * Usan el Chrome instalado en la computadora (no descargan ningún navegador).
 * Si los servidores ya están corriendo se reutilizan; si no, se levantan solos.
 */
export default defineConfig({
  testDir: "./e2e",
  // Comparten la misma base de datos: se corren de a una.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3001",
    channel: "chrome",
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "npm run start:prod",
      cwd: "../backend",
      url: "http://localhost:3000/api/salud",
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: "npm run dev",
      url: "http://localhost:3001",
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
