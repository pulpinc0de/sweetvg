"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoContrasena } from "@/components/ui/Campo";
import { Cargando } from "@/components/ui/Estados";
import { api } from "@/lib/api";
import { comoErrorDeApi } from "@/lib/errores";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import { RUTAS } from "@/lib/rutas";
import type { RespuestaRestablecer } from "@/types/auth";
import { TituloDePantalla } from "./MarcoAutenticacion";

interface Valores {
  nuevaContrasena: string;
  confirmacionContrasena: string;
}
const CAMPOS = ["nuevaContrasena", "confirmacionContrasena"] as const;

function EnlaceInvalido({ mensajes }: { mensajes: string[] }) {
  return (
    <div className="flex flex-col gap-4">
      <Alerta tono="error" mensajes={mensajes} />
      <Link
        href="/recuperar-contrasena"
        className="text-center font-semibold text-terracotta-text hover:underline"
      >
        Pedir un enlace nuevo
      </Link>
    </div>
  );
}

/** Elegir una contraseña nueva con el enlace que llegó por correo. */
export function FormularioRestablecer() {
  const token = useSearchParams().get("token") ?? "";
  const [generales, setGenerales] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm<Valores>();

  // Antes de mostrar el formulario se consulta si el enlace todavía sirve (sin gastarlo).
  const enlace = useQuery({
    queryKey: ["enlace-de-recuperacion", token],
    queryFn: async () => {
      await api("auth/recuperar/validar-enlace", { metodo: "POST", cuerpo: { token } });
      // El servidor responde sin contenido; la librería de consultas exige un valor.
      return true;
    },
    enabled: token !== "",
    retry: false,
    staleTime: Infinity,
  });

  const restablecer = useMutation({
    mutationFn: (valores: Valores) =>
      api<RespuestaRestablecer>("auth/restablecer", {
        metodo: "POST",
        cuerpo: { token, ...valores },
      }),
    onError: (error) => setGenerales(aplicarErroresDelServidor(error, setError, CAMPOS)),
  });

  if (token === "") {
    return (
      <>
        <TituloDePantalla>Enlace no válido</TituloDePantalla>
        <EnlaceInvalido mensajes={["El enlace está incompleto. Pedí uno nuevo para continuar."]} />
      </>
    );
  }
  if (enlace.isPending) {
    return (
      <>
        <TituloDePantalla>Nueva contraseña</TituloDePantalla>
        <Cargando texto="Verificando el enlace…" />
      </>
    );
  }
  if (enlace.isError) {
    return (
      <>
        <TituloDePantalla>Enlace no válido</TituloDePantalla>
        <EnlaceInvalido mensajes={comoErrorDeApi(enlace.error).mensajes} />
      </>
    );
  }

  if (restablecer.isSuccess) {
    const destino =
      restablecer.data.origen === "panel" ? RUTAS.panel.ingresar : RUTAS.tienda.ingresar;
    return (
      <>
        <TituloDePantalla>¡Listo!</TituloDePantalla>
        <div className="flex flex-col gap-4">
          <Alerta tono="exito" mensajes={[restablecer.data.mensaje]} />
          <Link
            href={destino}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-terracotta px-5 py-2 text-sm font-semibold text-white hover:bg-terracotta-dark"
          >
            Ir a iniciar sesión
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <TituloDePantalla descripcion="Elegí la contraseña con la que vas a ingresar de ahora en más.">
        Nueva contraseña
      </TituloDePantalla>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((valores) => {
          setGenerales([]);
          restablecer.mutate(valores);
        })}
      >
        <Alerta tono="error" mensajes={generales} />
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
        <Boton type="submit" anchoCompleto cargando={restablecer.isPending}>
          Guardar contraseña
        </Boton>
      </form>
    </>
  );
}
