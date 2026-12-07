import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { CampoFechaHora, type ModoFechaHora } from "./CampoFechaHora";
import { borrarFecha, elegirFecha, elegirHora } from "@/test/utilidades";

function Probar({ modo, inicial = "", required }: { modo?: ModoFechaHora; inicial?: string; required?: boolean }) {
  const [valor, setValor] = useState(inicial);
  return (
    <>
      <CampoFechaHora etiqueta="Cuándo" modo={modo} value={valor} onChange={setValor} required={required} />
      <output aria-label="valor">{valor}</output>
    </>
  );
}

const valor = () => screen.getByLabelText("valor");

describe("CampoFechaHora", () => {
  it("muestra el marcador mientras no hay nada elegido", () => {
    render(<Probar />);

    expect(screen.getByRole("button", { name: "Cuándo" })).toHaveTextContent("dd/mm/aaaa");
  });

  it("elige un día en el calendario, lo muestra a la argentina y devuelve AAAA-MM-DD", async () => {
    render(<Probar />);

    await elegirFecha("Cuándo", "2027-02-18");

    expect(valor()).toHaveTextContent("2027-02-18");
    expect(screen.getByRole("button", { name: "Cuándo: 18/02/2027" })).toHaveTextContent("18/02/2027");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("abre en el mes de la fecha que ya tiene y marca el día elegido", async () => {
    render(<Probar inicial="2026-03-09" />);

    await userEvent.click(screen.getByLabelText("Cuándo"));
    const calendario = await screen.findByRole("dialog");

    expect(within(calendario).getByRole("combobox", { name: "Elegir el mes" })).toHaveValue("2");
    expect(within(calendario).getByRole("button", { name: /9 de marzo de 2026, seleccionado/ })).toBeInTheDocument();
  });

  it("deja borrar una fecha opcional, pero no una obligatoria", async () => {
    const { unmount } = render(<Probar inicial="2026-03-09" />);
    await borrarFecha("Cuándo");
    expect(valor()).toBeEmptyDOMElement();
    unmount();

    render(<Probar inicial="2026-03-09" required />);
    await userEvent.click(screen.getByLabelText(/Cuándo/));
    const calendario = await screen.findByRole("dialog");
    expect(within(calendario).queryByRole("button", { name: "Borrar" })).not.toBeInTheDocument();
  });

  it("puede no ofrecer Borrar aunque el campo no sea obligatorio", async () => {
    render(<CampoFechaHora etiqueta="A las" modo="hora" value="09:00" onChange={() => {}} permiteBorrar={false} />);

    await userEvent.click(screen.getByLabelText("A las"));
    const selector = await screen.findByRole("dialog");

    expect(within(selector).queryByRole("button", { name: "Borrar" })).not.toBeInTheDocument();
    expect(within(selector).getByRole("button", { name: "Listo" })).toBeInTheDocument();
  });

  it("en modo hora elige horas y minutos en 24 h y devuelve HH:mm", async () => {
    render(<Probar modo="hora" />);
    expect(screen.getByRole("button", { name: "Cuándo" })).toHaveTextContent("hh:mm");

    await elegirHora("Cuándo", "16:35");

    expect(valor()).toHaveTextContent("16:35");
    expect(screen.getByRole("button", { name: "Cuándo: 16:35" })).toBeInTheDocument();
  });

  it("en modo hora, si solo se toca la hora, los minutos quedan en 00", async () => {
    render(<Probar modo="hora" />);

    await userEvent.click(screen.getByLabelText("Cuándo"));
    const selector = await screen.findByRole("dialog");
    await userEvent.click(within(within(selector).getByRole("group", { name: "Horas" })).getByRole("button", { name: "09" }));

    expect(valor()).toHaveTextContent("09:00");
  });

  it("en modo fecha y hora junta las dos cosas y no se cierra al elegir el día", async () => {
    render(<Probar modo="fechaHora" />);

    await userEvent.click(screen.getByLabelText("Cuándo"));
    const selector = await screen.findByRole("dialog");
    await userEvent.selectOptions(within(selector).getByRole("combobox", { name: "Elegir el año" }), "2026");
    await userEvent.selectOptions(within(selector).getByRole("combobox", { name: "Elegir el mes" }), "5");
    await userEvent.click(within(selector).getByRole("button", { name: /\s10 de junio de 2026$/ }));
    expect(valor()).toHaveTextContent("2026-06-10T00:00");
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await userEvent.click(within(within(selector).getByRole("group", { name: "Horas" })).getByRole("button", { name: "21" }));
    await userEvent.click(within(within(selector).getByRole("group", { name: "Minutos" })).getByRole("button", { name: "45" }));

    expect(valor()).toHaveTextContent("2026-06-10T21:45");
    expect(screen.getByRole("button", { name: "Cuándo: 10/06/2026 21:45" })).toBeInTheDocument();
    await userEvent.click(within(selector).getByRole("button", { name: "Listo" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("muestra el error y la ayuda junto al campo", () => {
    render(
      <CampoFechaHora etiqueta="Desde" value="" onChange={() => {}} error="La fecha es obligatoria." ayuda="No se usa" required />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("La fecha es obligatoria.");
    expect(screen.getByRole("button", { name: "Desde" })).toHaveAccessibleDescription("La fecha es obligatoria.");
    expect(screen.queryByText("No se usa")).not.toBeInTheDocument();
  });

  it("no se abre si está deshabilitado", async () => {
    render(<CampoFechaHora etiqueta="Desde" value="" onChange={() => {}} disabled />);

    await userEvent.click(screen.getByLabelText("Desde"));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
