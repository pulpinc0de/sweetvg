"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoContrasena } from "@/components/ui/Campo";
import { CLAVE_SESION } from "@/hooks/useSesion";
import { api } from "@/lib/api";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type { RespuestaMensaje } from "@/types/auth";

interface Valores {
  contrasenaActual: string;
  nuevaContrasena: string;
  confirmacionContrasena: string;
}
const CAMPOS = ["contrasenaActual", "nuevaContrasena", "confirmacionContrasena"] as const;

interface Props {
  /** Se ejecuta cuando la contraseña ya se cambió (por ejemplo, para llevar al panel). */
  alExito?: () => void;
}

/** Cambiar la contraseña estando dentro. También es la pantalla del primer ingreso del personal. */
export function FormularioCambiarContrasena({ alExito }: Props) {
  const clienteDeConsultas = useQueryClient();
  const [generales, setGenerales] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    reset,
    formState: { errors },
  } = useForm<Valores>();

  const cambiar = useMutation({
    mutationFn: (valores: Valores) =>
      api<RespuestaMensaje>("auth/cambiar-contrasena", { metodo: "POST", cuerpo: valores }),
    onSuccess: async () => {
      reset();
      // El servidor ya no exige el cambio: se vuelve a pedir el perfil para que la pantalla lo sepa.
      await clienteDeConsultas.invalidateQueries({ queryKey: CLAVE_SESION });
      alExito?.();
    },
    onError: (error) => setGenerales(aplicarErroresDelServidor(error, setError, CAMPOS)),
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={handleSubmit((valores) => {
        setGenerales([]);
        cambiar.mutate(valores);
      })}
    >
      <Alerta tono="error" mensajes={generales} />
      {cambiar.isSuccess && <Alerta tono="exito" mensajes={[cambiar.data.mensaje]} />}
      <CampoContrasena
        etiqueta="Contraseña actual"
        autoComplete="current-password"
        required
        error={errors.contrasenaActual?.message}
        {...register("contrasenaActual", { required: "Ingresá tu contraseña actual." })}
      />
      <CampoContrasena
        etiqueta="Contraseña nueva"
        autoComplete="new-password"
        required
        ayuda="Al menos 8 caracteres, con al menos una letra y un número."
        error={errors.nuevaContrasena?.message}
        {...register("nuevaContrasena", { required: "Ingresá la contraseña nueva." })}
      />
      <CampoContrasena
        etiqueta="Repetí la contraseña nueva"
        autoComplete="new-password"
        required
        error={errors.confirmacionContrasena?.message}
        {...register("confirmacionContrasena", {
          required: "Repetí la contraseña nueva.",
          validate: (valor) =>
            valor === getValues("nuevaContrasena") || "Las contraseñas no coinciden.",
        })}
      />
      <Boton type="submit" cargando={cambiar.isPending} className="self-start">
        Cambiar contraseña
      </Boton>
    </form>
  );
}
