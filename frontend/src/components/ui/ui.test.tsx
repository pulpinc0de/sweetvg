import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Alerta } from "./Alerta";
import { CampoCasilla, CampoContrasena, CampoTexto } from "./Campo";
import { ConfirmarAccion, ResumenDeCambios, ResumenDeDatos } from "./ConfirmarAccion";
import { Dialogo } from "./Dialogo";
import { EstadoError } from "./Estados";
import { SelectorDeEstrellas } from "./Estrellas";
import { Paginador } from "./Paginador";

describe("componentes base", () => {
  it("una alerta con varios mensajes los lista", () => {
    render(<Alerta tono="error" mensajes={["Uno", "Dos"]} />);

    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("el estado de error muestra todos los mensajes", () => {
    render(<EstadoError mensajes={["Uno", "Dos"]} />);

    expect(screen.getByText("Dos")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("los campos marcan su error", () => {
    render(
      <>
        <CampoTexto etiqueta="Nombre" error="Falta el nombre" />
        <CampoContrasena etiqueta="Clave" error="Falta la clave" />
        <CampoCasilla etiqueta="Acepto" error="Tenés que aceptar" />
      </>,
    );

    expect(screen.getByLabelText("Nombre")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Tenés que aceptar")).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toHaveAttribute("aria-describedby");
  });

  it("las estrellas marcan su error", () => {
    render(<SelectorDeEstrellas etiqueta="Calidad" valor={0} alCambiar={vi.fn()} error="Elegí una" />);

    expect(screen.getByRole("group")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Elegí una")).toBeInTheDocument();
  });

  it("el paginador no aparece sin resultados y permite volver", () => {
    const alCambiar = vi.fn();
    const { rerender, container } = render(
      <Paginador pagina={1} limite={10} total={0} alCambiar={alCambiar} />,
    );
    expect(container).toBeEmptyDOMElement();

    rerender(<Paginador pagina={2} limite={10} total={30} alCambiar={alCambiar} />);
    fireEvent.click(screen.getByRole("button", { name: "Anterior" }));
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    expect(alCambiar.mock.calls).toEqual([[1], [3]]);
  });

  it("el diálogo se cierra al tocar afuera, salvo que esté bloqueado", () => {
    const alCerrar = vi.fn();
    const dialogo = (abierto: boolean, bloqueado?: boolean) => (
      <Dialogo abierto={abierto} titulo="Aviso" alCerrar={alCerrar} bloqueado={bloqueado}>
        <p>Contenido</p>
      </Dialogo>
    );
    const { rerender } = render(dialogo(true, true));
    const elemento = screen.getByRole("dialog");
    const cancelar = () => {
      const evento = new Event("cancel", { cancelable: true });
      fireEvent(elemento, evento);
      return evento.defaultPrevented;
    };

    fireEvent.click(elemento);
    expect(cancelar()).toBe(true);
    expect(alCerrar).not.toHaveBeenCalled();

    rerender(dialogo(true));
    fireEvent.click(screen.getByText("Contenido"));
    expect(alCerrar).not.toHaveBeenCalled();
    expect(cancelar()).toBe(false);
    fireEvent.click(elemento);
    expect(alCerrar).toHaveBeenCalledTimes(1);

    rerender(dialogo(false));
    expect(elemento).not.toHaveAttribute("open");
  });

  it("la confirmación destaca las acciones peligrosas", () => {
    const alConfirmar = vi.fn();
    render(
      <ConfirmarAccion
        abierto
        peligro
        titulo="¿Seguro?"
        textoConfirmar="Borrar"
        alConfirmar={alConfirmar}
        alCancelar={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Borrar" }));

    expect(alConfirmar).toHaveBeenCalled();
  });

  it("resume los datos y los cambios", () => {
    const { rerender } = render(<ResumenDeDatos filas={[["Correo", ""]]} />);
    expect(screen.getByText("—")).toBeInTheDocument();

    rerender(<ResumenDeCambios filas={[["Nombre", "Ana", "Ana"]]} />);
    expect(screen.getByText("No cambiaste ningún dato.")).toBeInTheDocument();

    rerender(<ResumenDeCambios filas={[["Nombre", "Ana", null as unknown as string]]} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
