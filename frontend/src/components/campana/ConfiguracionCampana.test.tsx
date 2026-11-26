import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import type { ConfiguracionCampana as Configuracion } from "@/types/campana";
import { ConfiguracionCampana } from "./ConfiguracionCampana";

const configuracion = (cambios: Partial<Configuracion> = {}): Configuracion => ({
  umbralInactividadDias: 60,
  diasSeguimiento: 30,
  diaEjecucion: 1,
  horaEjecucion: "09:00",
  plantillaCorreo: "Hola {nombre_cliente}, volvé por {categoria_favorita}.",
  plantillaCorreoSinCompras: "Hola {nombre_cliente}, animate.",
  comprasClienteFrecuente: 3,
  diasRecordatorioCupon: 5,
  reglas: [
    { segmento: "SinCompras", etiqueta: "Nunca compró", porcentajePrincipal: 10, porcentajePrueba: 15 },
    { segmento: "Ocasional", etiqueta: "Ocasional", porcentajePrincipal: 10, porcentajePrueba: 15 },
    { segmento: "Frecuente", etiqueta: "Frecuente", porcentajePrincipal: 15, porcentajePrueba: 20 },
  ],
  activa: true,
  proximaEjecucion: "2026-11-16T12:00:00.000Z",
  variables: { inactivos: ["nombre_cliente", "categoria_favorita"], sinCompras: ["nombre_cliente"] },
  ultimasEjecuciones: [],
  ...cambios,
});

afterEach(() => vi.unstubAllGlobals());

describe("ConfiguracionCampana", () => {
  it("muestra el estado y la próxima ejecución", async () => {
    simularRespuestas({ status: 200, cuerpo: configuracion() });
    renderConProveedores(<ConfiguracionCampana />);

    expect(await screen.findByText("Campaña activa")).toBeInTheDocument();
    expect(screen.getByText(/Próxima ejecución: 16\/11\/2026 09:00/)).toBeInTheDocument();
    expect(screen.getByText("La campaña todavía no se ejecutó.")).toBeInTheDocument();
  });

  it("guarda todos los parámetros y muestra la confirmación del servidor", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: configuracion() },
      {
        status: 200,
        cuerpo: {
          ...configuracion({ umbralInactividadDias: 30 }),
          mensaje: "Configuración guardada. Próxima ejecución del módulo: lunes.",
        },
      },
    );
    renderConProveedores(<ConfiguracionCampana />);

    const umbral = await screen.findByLabelText("Días sin compras para escribirle");
    await userEvent.clear(umbral);
    await userEvent.type(umbral, "30");
    await userEvent.click(screen.getByRole("button", { name: "Guardar configuración" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar configuración" }));

    expect(await screen.findByText(/Configuración guardada/)).toBeInTheDocument();
    const [ruta, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(ruta).toContain("campana-reactivacion");
    expect(opciones.method).toBe("PATCH");
    expect(JSON.parse(opciones.body as string)).toMatchObject({ umbralInactividadDias: 30, activa: true });
  });

  it("muestra junto al campo el error que devuelve el servidor", async () => {
    simularRespuestas(
      { status: 200, cuerpo: configuracion() },
      errorDelServidor(400, {
        errores: {
          umbralInactividadDias: [
            "El umbral mínimo de inactividad es 7 días para evitar envíos masivos no deseados.",
          ],
        },
      }),
    );
    renderConProveedores(<ConfiguracionCampana />);

    const umbral = await screen.findByLabelText("Días sin compras para escribirle");
    await userEvent.clear(umbral);
    await userEvent.type(umbral, "5");
    await userEvent.click(screen.getByRole("button", { name: "Guardar configuración" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar configuración" }));

    expect(await screen.findByText(/El umbral mínimo de inactividad es 7 días/)).toBeInTheDocument();
  });

  it("previsualiza el correo que arma el servidor", async () => {
    simularRespuestas(
      { status: 200, cuerpo: configuracion() },
      { status: 200, cuerpo: { asunto: "¡Te extrañamos, María!", html: "<p>Hola María</p>" } },
    );
    renderConProveedores(<ConfiguracionCampana />);

    const botones = await screen.findAllByRole("button", { name: "Previsualizar este correo" });
    await userEvent.click(botones[0]);

    const dialogo = await screen.findByRole("dialog", { name: "Así le llega el correo" });
    expect(await within(dialogo).findByText("¡Te extrañamos, María!")).toBeInTheDocument();
    expect(within(dialogo).getByTitle("Vista previa del correo")).toBeInTheDocument();
  });

  it("desactivada no deja ejecutar", async () => {
    simularRespuestas({ status: 200, cuerpo: configuracion({ activa: false, proximaEjecucion: null }) });
    renderConProveedores(<ConfiguracionCampana />);

    expect(await screen.findByText("Campaña desactivada")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ejecutar ahora" })).toBeDisabled();
  });

  it("pide confirmación con la cantidad de destinatarios y muestra el resultado", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: configuracion() },
      { status: 200, cuerpo: { sinCompras: 1, ocasionales: 1, frecuentes: 0, inactivos: 1, total: 2 } },
      {
        status: 200,
        cuerpo: {
          ejecucionId: "e1",
          fechaEjecucion: "2026-11-14T15:00:00.000Z",
          contactados: 2,
          sinCompras: 1,
          ocasionales: 1,
          frecuentes: 0,
          inactivos: 1,
          fallidos: [],
          mensaje: "La campaña se ejecutó: se les escribió a 2 clientes.",
        },
      },
      { status: 200, cuerpo: configuracion() },
    );
    renderConProveedores(<ConfiguracionCampana />);

    await userEvent.click(await screen.findByRole("button", { name: "Ejecutar ahora" }));
    const dialogo = await screen.findByRole("dialog", { name: "¿Ejecutar la campaña ahora?" });
    expect(await within(dialogo).findByText("2")).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole("button", { name: "Sí, ejecutar" }));

    expect(
      await screen.findByText("La campaña se ejecutó: se les escribió a 2 clientes."),
    ).toBeInTheDocument();
    const [ruta, opciones] = simulado.mock.calls[2] as [string, RequestInit];
    expect(ruta).toContain("campana-reactivacion/ejecutar");
    expect(opciones.method).toBe("POST");
  });

  it("guarda el descuento de cada grupo y lo muestra en la confirmación", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: configuracion() },
      { status: 200, cuerpo: { ...configuracion(), mensaje: "Configuración guardada." } },
    );
    renderConProveedores(<ConfiguracionCampana />);

    const prueba = await screen.findByLabelText("Porcentaje de prueba (frecuente)");
    await userEvent.clear(prueba);
    await userEvent.type(prueba, "12,5");
    await userEvent.click(screen.getByRole("button", { name: "Guardar configuración" }));
    const dialogo = await screen.findByRole("dialog", { name: "¿Guardar la configuración de la campaña?" });
    expect(within(dialogo).getByText("Cupón: frecuente")).toBeInTheDocument();
    expect(within(dialogo).getByText("15% (prueba 12,5%)")).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole("button", { name: "Sí, guardar configuración" }));

    expect(await screen.findByText("Configuración guardada.")).toBeInTheDocument();
    const [, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    const cuerpo = JSON.parse(opciones.body as string);
    expect(cuerpo).toMatchObject({ comprasClienteFrecuente: 3, diasRecordatorioCupon: 5 });
    expect(cuerpo.reglas).toEqual([
      { segmento: "SinCompras", porcentajePrincipal: 10, porcentajePrueba: 15 },
      { segmento: "Ocasional", porcentajePrincipal: 10, porcentajePrueba: 15 },
      { segmento: "Frecuente", porcentajePrincipal: 15, porcentajePrueba: 12.5 },
    ]);
  });

  it("muestra junto al porcentaje el error que devuelve el servidor", async () => {
    simularRespuestas(
      { status: 200, cuerpo: configuracion() },
      errorDelServidor(400, { errores: { "reglas.1.porcentajePrueba": ["Escribí un porcentaje de 1 a 50."] } }),
    );
    renderConProveedores(<ConfiguracionCampana />);

    const prueba = await screen.findByLabelText("Porcentaje de prueba (ocasional)");
    await userEvent.clear(prueba);
    await userEvent.type(prueba, "60");
    await userEvent.click(screen.getByRole("button", { name: "Guardar configuración" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar configuración" }));

    expect(await screen.findByText("Escribí un porcentaje de 1 a 50.")).toBeInTheDocument();
    expect(screen.getByLabelText("Porcentaje de prueba (ocasional)")).toHaveAttribute("aria-invalid", "true");
  });
});
