"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoTexto } from "@/components/ui/Campo";
import { api } from "@/lib/api";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type { RespuestaMensaje } from "@/types/auth";
import { TituloDePantalla } from "./MarcoAutenticacion";

const FORMATO_DE_CORREO = /^\S+@\S+\.\S+$/;

/** Pide el enlace para elegir una contraseña nueva. Sirve para clientes y para el personal. */
export function FormularioRecuperar() {
  const [generales, setGenerales] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<{ email: string }>();

  const solicitar = useMutation({
    mutationFn: (valores: { email: string }) =>
      api<RespuestaMensaje>("auth/recuperar", { metodo: "POST", cuerpo: valores }),
    onError: (error) => setGenerales(aplicarErroresDelServidor(error, setError, ["email"])),
  });

  return (
    <>
      <TituloDePantalla descripcion="Ingresá tu correo y te enviamos un enlace para elegir una contraseña nueva.">
        Recuperar contraseña
      </TituloDePantalla>

      {solicitar.isSuccess ? (
        <div className="flex flex-col gap-4">
          <Alerta tono="exito" mensajes={[solicitar.data.mensaje]} />
          <p className="text-sm text-ink-soft">
            El enlace sirve una sola vez y vence a los 30 minutos. Si no lo ves, revisá la carpeta de
            correo no deseado.
          </p>
        </div>
      ) : (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={handleSubmit((valores) => {
            setGenerales([]);
            solicitar.mutate(valores);
          })}
        >
          <Alerta tono="error" mensajes={generales} />
          <CampoTexto
            etiqueta="Correo electrónico"
            type="email"
            autoComplete="email"
            required
            error={errors.email?.message}
            {...register("email", {
              required: "Ingresá tu correo electrónico.",
              pattern: { value: FORMATO_DE_CORREO, message: "Ingresá un correo electrónico válido." },
            })}
          />
          <Boton type="submit" anchoCompleto cargando={solicitar.isPending}>
            Enviar enlace de recuperación
          </Boton>
        </form>
      )}

      <p className="mt-6 text-center text-sm">
        <Link href="/ingresar" className="font-semibold text-terracotta-text hover:underline">
          Volver a ingresar
        </Link>
      </p>
    </>
  );
}
