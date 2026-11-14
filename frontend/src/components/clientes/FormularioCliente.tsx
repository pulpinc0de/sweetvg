"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoAreaDeTexto, CampoTexto } from "@/components/ui/Campo";
import { consultarCoincidencias, useModificarCliente, useRegistrarCliente } from "@/hooks/useClientes";
import { comoErrorDeApi } from "@/lib/errores";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type { ClienteFicha, DatosCliente } from "@/types/clientes";
import { CoincidenciasDeCliente } from "./CoincidenciasDeCliente";

const FORMATO_DE_CORREO = /^\S+@\S+\.\S+$/;
const CAMPOS = ["nombre", "apellido", "telefono", "email", "notaInterna"] as const;

interface Props {
  /** Sin ficha es un alta; con ficha, la edición de ese cliente. */
  ficha?: ClienteFicha;
  alGuardar: (ficha: ClienteFicha) => void;
  /** Al registrar, el operador eligió un cliente que ya existía. Si no se indica, se usa `alGuardar`. */
  alElegirExistente?: (ficha: ClienteFicha) => void;
  alCancelar: () => void;
  textoGuardar?: string;
}

/** Alta presencial o edición de un cliente. Las reglas (teléfono único, correo) las valida el servidor. */
export function FormularioCliente({ ficha, alGuardar, alElegirExistente, alCancelar, textoGuardar }: Props) {
  const [generales, setGenerales] = useState<string[]>([]);
  /** Los clientes que se llaman igual, con los datos que se iban a registrar. */
  const [homonimos, setHomonimos] = useState<{
    mensaje: string;
    coincidencias: ClienteFicha[];
    valores: DatosCliente;
  } | null>(null);
  const formulario = useForm<DatosCliente>({
    defaultValues: {
      nombre: ficha?.nombre ?? "",
      apellido: ficha?.apellido ?? "",
      telefono: ficha?.telefono ?? "",
      email: ficha?.email ?? "",
      notaInterna: ficha?.notaInterna ?? "",
    },
  });
  const registrar = useRegistrarCliente();
  const modificar = useModificarCliente(ficha?.id ?? "");
  const guardando = registrar.isPending || modificar.isPending;
  const correoBloqueado = ficha?.restricciones.cambiarEmail ?? null;
  const {
    register,
    formState: { errors },
  } = formulario;

  return (
    <form
      noValidate
      className="flex max-w-xl flex-col gap-4"
      onSubmit={formulario.handleSubmit((valores) => {
        setGenerales([]);
        const opciones = {
          onSuccess: alGuardar,
          onError: (error: unknown) =>
            setGenerales(aplicarErroresDelServidor(error, formulario.setError, CAMPOS)),
        };
        if (ficha) {
          modificar.mutate(valores, opciones);
          return;
        }
        registrar.mutate(valores, {
          onSuccess: alGuardar,
          onError: (error: unknown) => {
            const deApi = comoErrorDeApi(error);
            if (deApi.codigo !== "POSIBLE_DUPLICADO") {
              opciones.onError(error);
              return;
            }
            consultarCoincidencias(valores.nombre, valores.apellido)
              .then((coincidencias) => setHomonimos({ mensaje: deApi.mensajes[0], coincidencias, valores }))
              .catch((otro: unknown) => setGenerales(comoErrorDeApi(otro).mensajes));
          },
        });
      })}
    >
      <Alerta tono="error" mensajes={generales} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          etiqueta="Nombre"
          autoComplete="off"
          required
          error={errors.nombre?.message}
          {...register("nombre", { required: "Ingresá el nombre." })}
        />
        <CampoTexto
          etiqueta="Apellido"
          autoComplete="off"
          required
          error={errors.apellido?.message}
          {...register("apellido", { required: "Ingresá el apellido." })}
        />
      </div>
      <CampoTexto
        etiqueta="Teléfono celular"
        type="tel"
        inputMode="numeric"
        autoComplete="off"
        required
        ayuda="Solo números, con el código de área. Por ejemplo: 3751401234."
        error={errors.telefono?.message}
        {...register("telefono", {
          required: "Ingresá el teléfono.",
          pattern: { value: /^\d+$/, message: "Ingresá solo números, sin espacios ni guiones." },
        })}
      />
      <CampoTexto
        etiqueta="Correo electrónico (opcional)"
        type="email"
        autoComplete="off"
        disabled={Boolean(correoBloqueado)}
        ayuda={correoBloqueado ?? undefined}
        error={errors.email?.message}
        {...register("email", {
          pattern: { value: FORMATO_DE_CORREO, message: "Ingresá un correo electrónico válido." },
        })}
      />
      <CampoAreaDeTexto
        etiqueta="Nota interna (opcional)"
        ayuda="Solo la ve el personal. Por ejemplo: alérgica a las nueces."
        maxLength={500}
        error={errors.notaInterna?.message}
        {...register("notaInterna")}
      />
      {homonimos ? (
        <CoincidenciasDeCliente
          mensaje={homonimos.mensaje}
          coincidencias={homonimos.coincidencias}
          registrando={registrar.isPending}
          alElegir={alElegirExistente ?? alGuardar}
          alRegistrarIgual={() =>
            registrar.mutate(
              { ...homonimos.valores, confirmarHomonimo: true },
              {
                onSuccess: alGuardar,
                onError: (error: unknown) => {
                  setHomonimos(null);
                  setGenerales(aplicarErroresDelServidor(error, formulario.setError, CAMPOS));
                },
              },
            )
          }
          alCorregir={() => setHomonimos(null)}
        />
      ) : (
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" cargando={guardando}>
            {textoGuardar ?? (ficha ? "Guardar cambios" : "Registrar cliente")}
          </Boton>
          <Boton variante="secundario" onClick={alCancelar} disabled={guardando}>
            Cancelar
          </Boton>
        </div>
      )}
    </form>
  );
}
