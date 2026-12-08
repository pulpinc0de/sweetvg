import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { comoErrorDeApi } from "./errores";

/**
 * Muestra los errores que devolvió el servidor: los de cada campo, junto a su input, y devuelve
 * los generales (y los de campos que este formulario no tiene) para mostrarlos en un aviso.
 * Siempre manda el servidor: si discrepa con lo que validó la pantalla, se muestra lo suyo.
 */
export function aplicarErroresDelServidor<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  camposDelFormulario: readonly (keyof T & string)[],
): string[] {
  const errorDeApi = comoErrorDeApi(error);
  const generales = [...errorDeApi.erroresGenerales];
  let huboErroresDeCampo = false;

  for (const [campo, mensajes] of Object.entries(errorDeApi.errores)) {
    if ((camposDelFormulario as readonly string[]).includes(campo)) {
      setError(campo as Path<T>, { type: "servidor", message: mensajes[0] });
      huboErroresDeCampo = true;
    } else {
      generales.push(...mensajes);
    }
  }
  // Solo si no hay nada que mostrar en ningún lado se usa un texto genérico.
  if (generales.length === 0 && !huboErroresDeCampo) return errorDeApi.mensajes;
  return generales;
}

/** Texto para mostrar el estado de una cuenta en un listado. */
export function comoTexto(valor: string | null | undefined, vacio = "—"): string {
  return valor && valor.trim() !== "" ? valor : vacio;
}
