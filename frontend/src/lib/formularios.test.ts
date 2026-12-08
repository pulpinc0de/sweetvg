import { describe, expect, it, vi } from "vitest";
import { ErrorDeApi, MENSAJE_ERROR_INESPERADO } from "./errores";
import { aplicarErroresDelServidor } from "./formularios";

interface Valores {
  email: string;
  contrasena: string;
}
const CAMPOS = ["email", "contrasena"] as const;

describe("aplicarErroresDelServidor", () => {
  it("pone cada error junto a su campo y devuelve los generales", () => {
    const setError = vi.fn();
    const error = new ErrorDeApi(
      400,
      "DATOS_INVALIDOS",
      { email: ["Ingresá un correo electrónico válido."] },
      ["Revisá los datos."],
    );

    const generales = aplicarErroresDelServidor<Valores>(error, setError, CAMPOS);

    expect(setError).toHaveBeenCalledWith("email", {
      type: "servidor",
      message: "Ingresá un correo electrónico válido.",
    });
    expect(generales).toEqual(["Revisá los datos."]);
  });

  it("un error de un campo que el formulario no tiene va al aviso general", () => {
    const setError = vi.fn();
    const error = new ErrorDeApi(400, "DATOS_INVALIDOS", { rol: ["Elegí una opción."] }, []);

    const generales = aplicarErroresDelServidor<Valores>(error, setError, CAMPOS);

    expect(setError).not.toHaveBeenCalled();
    expect(generales).toEqual(["Elegí una opción."]);
  });

  it("si todo se mostró junto a los campos, no queda aviso general", () => {
    const error = new ErrorDeApi(400, "DATOS_INVALIDOS", { email: ["Mal."] }, []);
    expect(aplicarErroresDelServidor<Valores>(error, vi.fn(), CAMPOS)).toEqual([]);
  });

  it("un error inesperado (no del servidor) se muestra con un texto genérico", () => {
    const generales = aplicarErroresDelServidor<Valores>(new Error("boom"), vi.fn(), CAMPOS);
    expect(generales).toEqual([MENSAJE_ERROR_INESPERADO]);
  });
});
