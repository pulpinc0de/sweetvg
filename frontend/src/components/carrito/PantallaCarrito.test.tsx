import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { PantallaCarrito } from "./PantallaCarrito";

// El retiro y el pago tienen sus propias pruebas: acá solo interesa que el carrito lo muestre
// y le avise si hay productos con problemas.
vi.mock("@/components/compras/RetiroYPago", () => ({
  RetiroYPago: ({ hayAvisos }: { hayAvisos: boolean }) => (
    <div data-testid="retiro-y-pago" data-avisos={String(hayAvisos)} />
  ),
}));

const item = (cambios = {}) => ({
  id: "i1",
  productoId: "p1",
  nombre: "Chocotorta",
  imagen: "/catalogo/chocotorta.svg",
  presentacion: "Porción",
  cantidad: 2,
  precioUnitario: 3200,
  subtotal: 6400,
  aviso: null,
  ...cambios,
});

const entera = (cambios = {}) =>
  item({
    id: "i2",
    productoId: "p2",
    nombre: "Tarta de Limón",
    presentacion: "Entera",
    cantidad: 1,
    precioUnitario: 15000,
    subtotal: 15000,
    ...cambios,
  });

const carrito = (items: unknown[], total: number) => ({
  status: 200,
  cuerpo: {
    items,
    cantidadTotal: (items as { cantidad: number }[]).reduce((suma, i) => suma + i.cantidad, 0),
    total,
  },
});

const fila = (nombre: RegExp) => screen.getByRole("row", { name: nombre });

afterEach(() => vi.unstubAllGlobals());

describe("PantallaCarrito", () => {
  it("muestra el estado de carga y después cada producto con su precio, subtotal y el total", async () => {
    simularRespuestas(carrito([item(), entera()], 21400));
    renderConProveedores(<PantallaCarrito />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando tu carrito");
    const chocotorta = await screen.findByRole("row", { name: /Chocotorta/ });

    expect(within(chocotorta).getByText("Porción")).toBeInTheDocument();
    // Precio individual, cantidad y subtotal de cada producto, tal como los calculó el servidor.
    expect(within(chocotorta).getByText(/3\.200/)).toBeInTheDocument();
    expect(within(chocotorta).getByRole("textbox")).toHaveValue("2");
    expect(within(chocotorta).getByText(/6\.400/)).toBeInTheDocument();
    expect(within(fila(/Tarta de Limón/)).getAllByText(/15\.000/)).toHaveLength(2);

    const total = fila(/^Total/);
    expect(within(total).getByText(/21\.400/)).toBeInTheDocument();
    expect(total).toHaveTextContent("3 unidades");
  });

  it("sin productos muestra el carrito vacío con un camino al catálogo", async () => {
    simularRespuestas(carrito([], 0));
    renderConProveedores(<PantallaCarrito />);

    expect(await screen.findByText("Tu carrito está vacío")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver productos" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("si falla la carga, muestra el motivo y permite reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(503, {
        codigo: "SERVICIO_NO_DISPONIBLE",
        erroresGenerales: ["No pudimos conectarnos con el servidor."],
      }),
      carrito([item()], 6400),
    );
    renderConProveedores(<PantallaCarrito />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos conectarnos");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByRole("row", { name: /Chocotorta/ })).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });

  it("agregar una unidad pide la cantidad nueva y muestra los valores que devuelve el servidor", async () => {
    const simulado = simularRespuestas(
      carrito([item()], 6400),
      carrito([item({ cantidad: 3, subtotal: 9600 })], 9600),
    );
    renderConProveedores(<PantallaCarrito />);
    await screen.findByRole("row", { name: /Chocotorta/ });

    await userEvent.click(screen.getByRole("button", { name: "Agregar una unidad de Chocotorta, Porción" }));

    await waitFor(() => expect(within(fila(/Chocotorta/)).getByRole("textbox")).toHaveValue("3"));
    expect(within(fila(/Chocotorta/)).getAllByText(/9\.600/).length).toBeGreaterThan(0);
    expect(within(fila(/^Total/)).getByText(/9\.600/)).toBeInTheDocument();

    const [ruta, opciones] = simulado.mock.calls[1];
    expect(ruta).toBe("/api/carrito/items/i1");
    expect(opciones.method).toBe("PATCH");
    expect(JSON.parse(opciones.body)).toEqual({ cantidad: 3 });
  });

  it("descontar una unidad pide la cantidad nueva", async () => {
    const simulado = simularRespuestas(
      carrito([item()], 6400),
      carrito([item({ cantidad: 1, subtotal: 3200 })], 3200),
    );
    renderConProveedores(<PantallaCarrito />);
    await screen.findByRole("row", { name: /Chocotorta/ });

    await userEvent.click(screen.getByRole("button", { name: "Descontar una unidad de Chocotorta, Porción" }));

    await waitFor(() => expect(within(fila(/Chocotorta/)).getByRole("textbox")).toHaveValue("1"));
    expect(JSON.parse(simulado.mock.calls[1][1].body)).toEqual({ cantidad: 1 });
  });

  it("si se supera el stock, el error del servidor aparece junto al producto", async () => {
    simularRespuestas(
      carrito([item()], 6400),
      errorDelServidor(422, {
        errores: { cantidad: ["Sin stock suficiente. La cantidad máxima es 2."] },
      }),
    );
    renderConProveedores(<PantallaCarrito />);
    await screen.findByRole("row", { name: /Chocotorta/ });

    await userEvent.click(screen.getByRole("button", { name: "Agregar una unidad de Chocotorta, Porción" }));

    expect(await within(fila(/Chocotorta/)).findByRole("alert")).toHaveTextContent(
      "Sin stock suficiente. La cantidad máxima es 2.",
    );
    // Lo que se ve sigue siendo lo que el servidor tiene.
    expect(within(fila(/Chocotorta/)).getByRole("textbox")).toHaveValue("2");
  });

  it("Eliminar saca el producto y el servidor recalcula el total", async () => {
    const simulado = simularRespuestas(
      carrito([item(), entera()], 21400),
      carrito([entera()], 15000),
    );
    renderConProveedores(<PantallaCarrito />);
    await screen.findByRole("row", { name: /Chocotorta/ });

    await userEvent.click(screen.getByRole("button", { name: "Eliminar Chocotorta, Porción del carrito" }));

    await waitFor(() => expect(screen.queryByRole("row", { name: /Chocotorta/ })).not.toBeInTheDocument());
    expect(within(fila(/^Total/)).getByText(/15\.000/)).toBeInTheDocument();
    expect(simulado.mock.calls[1][0]).toBe("/api/carrito/items/i1");
    expect(simulado.mock.calls[1][1].method).toBe("DELETE");
  });

  describe("bajar la cantidad a cero", () => {
    it("pregunta antes de sacar el producto y no hace nada si se cancela", async () => {
      const simulado = simularRespuestas(carrito([item({ cantidad: 1, subtotal: 3200 })], 3200));
      renderConProveedores(<PantallaCarrito />);
      await screen.findByRole("row", { name: /Chocotorta/ });

      await userEvent.click(screen.getByRole("button", { name: /Descontar/ }));

      const dialogo = await screen.findByRole("dialog");
      expect(within(dialogo).getByText(/se saca del carrito/)).toBeInTheDocument();
      await userEvent.click(within(dialogo).getByRole("button", { name: "No, dejarlo" }));

      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(screen.getByRole("row", { name: /Chocotorta/ })).toBeInTheDocument();
      expect(simulado).toHaveBeenCalledTimes(1);
    });

    it("al confirmar lo saca y, si era el último, muestra el carrito vacío", async () => {
      const simulado = simularRespuestas(
        carrito([item({ cantidad: 1, subtotal: 3200 })], 3200),
        carrito([], 0),
      );
      renderConProveedores(<PantallaCarrito />);
      await screen.findByRole("row", { name: /Chocotorta/ });

      await userEvent.click(screen.getByRole("button", { name: /Descontar/ }));
      await userEvent.click(
        within(await screen.findByRole("dialog")).getByRole("button", { name: "Sí, sacarlo" }),
      );

      expect(await screen.findByText("Tu carrito está vacío")).toBeInTheDocument();
      expect(simulado.mock.calls[1][1].method).toBe("DELETE");
    });
  });

  it("marca el producto que ya no se puede comprar con el motivo que informa el servidor", async () => {
    simularRespuestas(
      carrito([item({ aviso: "No hay stock suficiente. Podés llevar hasta 1." })], 6400),
    );
    renderConProveedores(<PantallaCarrito />);

    const chocotorta = await screen.findByRole("row", { name: /Chocotorta/ });

    expect(within(chocotorta).getByText("No hay stock suficiente. Podés llevar hasta 1.")).toBeInTheDocument();
    expect(screen.getByText(/Revisá los productos marcados/)).toBeInTheDocument();
  });

  it("debajo de los productos ofrece elegir el retiro y pagar, y le avisa si hay productos con problemas", async () => {
    simularRespuestas(carrito([item({ aviso: "Sin stock disponible." })], 6400));
    renderConProveedores(<PantallaCarrito />);

    const retiro = await screen.findByTestId("retiro-y-pago");

    expect(retiro).toHaveAttribute("data-avisos", "true");
  });

  it("con el carrito vacío no ofrece pagar", async () => {
    simularRespuestas(carrito([], 0));
    renderConProveedores(<PantallaCarrito />);

    await screen.findByText("Tu carrito está vacío");

    expect(screen.queryByTestId("retiro-y-pago")).not.toBeInTheDocument();
  });
});
