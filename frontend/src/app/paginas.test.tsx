import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { isValidElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ErrorDeApi } from "@/lib/errores";
import { Providers } from "./providers";

// Las tipografías las descarga Next al compilar: acá solo importan sus variables.
vi.mock("next/font/google", () => ({
  Crimson_Text: () => ({ variable: "fuente-crimson" }),
  Aboreto: () => ({ variable: "fuente-aboreto" }),
  Arizonia: () => ({ variable: "fuente-arizonia" }),
}));

type Pantalla = ComponentType<Record<string, unknown>> | (() => Promise<ReactNode>);
const modulos = import.meta.glob<{ default: Pantalla }>("./**/{page,layout}.tsx", { eager: true });

const parametros = {
  children: <p>contenido</p>,
  params: Promise.resolve({ id: "x", token: "x" }),
  searchParams: Promise.resolve({}),
};

describe("páginas y diseños", () => {
  // Cada una solo arma su pantalla, que tiene sus propias pruebas.
  it.each(Object.entries(modulos))("%s arma su contenido", async (ruta, { default: Pantalla }) => {
    // Las que redirigen (por ejemplo, a una sección de la portada) lo hacen lanzando un aviso de Next.
    const resultado: unknown = await (async () => (Pantalla as (p: unknown) => unknown)(parametros))().catch(
      (error: { digest?: string }) => (String(error.digest).startsWith("NEXT_REDIRECT") ? null : Promise.reject(error)),
    );

    expect(resultado === null || isValidElement(resultado)).toBe(true);
    expect(ruta).toMatch(/(page|layout)\.tsx$/);
  });

  it("el diseño principal usa el idioma y las tipografías", async () => {
    const { default: Diseno } = modulos["./layout.tsx"];
    const Componente = Diseno as ComponentType<{ children: ReactNode }>;

    const html = renderToStaticMarkup(<Componente>hola</Componente>);

    expect(html).toContain('lang="es"');
    expect(html).toContain("fuente-crimson fuente-aboreto fuente-arizonia");
  });
});

describe("proveedor de consultas", () => {
  function Reintentos() {
    const retry = useQueryClient().getDefaultOptions().queries?.retry as (
      intentos: number,
      error: Error,
    ) => boolean;
    const de = (status: number) => new ErrorDeApi(status, "ERROR_INTERNO", {}, []);
    const casos = [retry(0, de(403)), retry(0, de(500)), retry(0, new Error()), retry(2, de(500))];
    return <p>{casos.join(",")}</p>;
  }

  it("no repite lo que no se arregla repitiendo, y reutiliza el cliente en el navegador", () => {
    const clientes: QueryClient[] = [];
    function Anotar() {
      clientes.push(useQueryClient());
      return null;
    }

    render(
      <Providers>
        <Reintentos />
        <Anotar />
      </Providers>,
    );
    render(
      <Providers>
        <Anotar />
      </Providers>,
    );

    expect(screen.getByText("false,true,true,false")).toBeInTheDocument();
    expect(new Set(clientes).size).toBe(1);
  });

  it("en el servidor arma uno nuevo", () => {
    vi.stubGlobal("window", undefined);

    const html = renderToString(
      <Providers>
        <span>servidor</span>
      </Providers>,
    );
    vi.unstubAllGlobals();

    expect(html).toContain("servidor");
  });
});
