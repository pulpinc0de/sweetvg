"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoContrasena, CampoTexto } from "@/components/ui/Campo";
import { useGuardarSesion } from "@/hooks/useSesion";
import { api } from "@/lib/api";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import { RUTAS, rutaInternaSegura } from "@/lib/rutas";
import type { RespuestaSesion } from "@/types/auth";
import { BotonGoogle } from "./BotonGoogle";
import { TituloDePantalla } from "./MarcoAutenticacion";

interface Valores {
  email: string;
  contrasena: string;
}
const CAMPOS = ["email", "contrasena"] as const;
const FORMATO_DE_CORREO = /^\S+@\S+\.\S+$/;

/** Ingreso con correo y contraseña (o con Google), para la tienda o para el panel interno. */
export function FormularioIngreso({ superficie }: { superficie: "tienda" | "panel" }) {
  const router = useRouter();
  const siguiente = useSearchParams().get("siguiente");
  const guardarSesion = useGuardarSesion();
  const [generales, setGenerales] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Valores>();

  function irAlDestino(sesion: RespuestaSesion) {
    if (superficie === "panel") {
      router.replace(
        sesion.usuario.cambioObligatorio ? RUTAS.panel.cambiarContrasena : RUTAS.panel.inicio,
      );
    } else {
      router.replace(rutaInternaSegura(siguiente, RUTAS.tienda.inicio));
    }
  }

  const ingresar = useMutation({
    mutationFn: (valores: Valores) =>
      api<RespuestaSesion>(`auth/${superficie}/login`, { metodo: "POST", cuerpo: valores }),
    onSuccess: (sesion) => {
      guardarSesion(sesion.usuario);
      irAlDestino(sesion);
    },
    onError: (error) => setGenerales(aplicarErroresDelServidor(error, setError, CAMPOS)),
  });

  return (
    <>
      <TituloDePantalla
        descripcion={
          superficie === "panel"
            ? "Acceso para el personal de la pastelería."
            : "Ingresá para comprar y seguir tus pedidos."
        }
      >
        {superficie === "panel" ? "Panel interno" : "Ingresar"}
      </TituloDePantalla>

      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((valores) => {
          setGenerales([]);
          ingresar.mutate(valores);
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
        <CampoContrasena
          etiqueta="Contraseña"
          autoComplete="current-password"
          required
          error={errors.contrasena?.message}
          {...register("contrasena", { required: "Ingresá tu contraseña." })}
        />
        <Boton type="submit" anchoCompleto cargando={ingresar.isPending}>
          Ingresar
        </Boton>
        <Link
          href="/recuperar-contrasena"
          className="text-center text-sm font-medium text-terracotta-text hover:underline"
        >
          ¿Olvidaste tu contraseña?
        </Link>
      </form>

      <div className="mt-6">
        <BotonGoogle superficie={superficie} alExito={irAlDestino} />
      </div>

      {superficie === "tienda" && (
        <p className="mt-6 text-center text-sm text-ink-soft">
          ¿Todavía no tenés cuenta?{" "}
          <Link href="/registro" className="font-semibold text-terracotta-text hover:underline">
            Crear cuenta
          </Link>
        </p>
      )}
    </>
  );
}
