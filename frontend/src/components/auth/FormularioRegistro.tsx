"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoCasilla, CampoContrasena, CampoTexto } from "@/components/ui/Campo";
import { useGuardarSesion } from "@/hooks/useSesion";
import { api } from "@/lib/api";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import { RUTAS } from "@/lib/rutas";
import type { RespuestaRegistro } from "@/types/auth";
import { TituloDePantalla } from "./MarcoAutenticacion";
import { ReenviarVerificacion } from "./ReenviarVerificacion";

interface Valores {
  nombre: string;
  apellido: string;
  telefono: string;
  email: string;
  contrasena: string;
  confirmacionContrasena: string;
  aceptaTerminos: boolean;
}
const CAMPOS = [
  "nombre",
  "apellido",
  "telefono",
  "email",
  "contrasena",
  "confirmacionContrasena",
  "aceptaTerminos",
] as const;
const FORMATO_DE_CORREO = /^\S+@\S+\.\S+$/;

/** Alta de un cliente desde la tienda online. Todas las reglas las valida el servidor. */
export function FormularioRegistro() {
  const router = useRouter();
  const guardarSesion = useGuardarSesion();
  const [generales, setGenerales] = useState<string[]>([]);
  const [pendiente, setPendiente] = useState<{ email: string; mensaje?: string } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    control,
    formState: { errors },
  } = useForm<Valores>({ defaultValues: { aceptaTerminos: false } });
  // El botón se habilita recién cuando se aceptan los términos.
  const aceptaTerminos = useWatch({ control, name: "aceptaTerminos" });

  const registrar = useMutation({
    mutationFn: (valores: Valores) =>
      api<RespuestaRegistro>("auth/tienda/registro", { metodo: "POST", cuerpo: valores }),
    onSuccess: (respuesta, valores) => {
      if (respuesta.verificacionPendiente || !respuesta.sesion) {
        setPendiente({ email: valores.email, mensaje: respuesta.mensaje });
        return;
      }
      guardarSesion(respuesta.sesion.usuario);
      router.replace(RUTAS.tienda.inicio);
    },
    onError: (error) => setGenerales(aplicarErroresDelServidor(error, setError, CAMPOS)),
  });

  if (pendiente) {
    return (
      <>
        <TituloDePantalla>Revisá tu correo</TituloDePantalla>
        <div className="flex flex-col gap-4">
          <Alerta tono="exito" mensajes={pendiente.mensaje ? [pendiente.mensaje] : []}>
            {!pendiente.mensaje && "Te enviamos un correo para confirmar tu dirección."}
          </Alerta>
          <p className="text-ink-soft">
            Lo enviamos a <strong className="text-ink">{pendiente.email}</strong>. Abrí el enlace para
            terminar el registro. El enlace sirve una sola vez y vence en 30 minutos.
          </p>
          <p className="text-sm font-semibold">¿No te llegó?</p>
          <ReenviarVerificacion email={pendiente.email} />
        </div>
      </>
    );
  }

  return (
    <>
      <TituloDePantalla descripcion="Con tu cuenta podés comprar, pedir tortas y mesas dulces y seguir tus pedidos.">
        Crear cuenta
      </TituloDePantalla>

      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((valores) => {
          setGenerales([]);
          registrar.mutate(valores);
        })}
      >
        <Alerta tono="error" mensajes={generales} />
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto
            etiqueta="Nombre"
            autoComplete="given-name"
            required
            error={errors.nombre?.message}
            {...register("nombre", { required: "Ingresá tu nombre." })}
          />
          <CampoTexto
            etiqueta="Apellido"
            autoComplete="family-name"
            required
            error={errors.apellido?.message}
            {...register("apellido", { required: "Ingresá tu apellido." })}
          />
        </div>
        <CampoTexto
          etiqueta="Teléfono"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          required
          ayuda="Solo números, con el código de área. Por ejemplo: 3751123456."
          error={errors.telefono?.message}
          {...register("telefono", { required: "Ingresá tu teléfono." })}
        />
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
          autoComplete="new-password"
          required
          ayuda="Al menos 8 caracteres, con al menos una letra y un número."
          error={errors.contrasena?.message}
          {...register("contrasena", { required: "Ingresá una contraseña." })}
        />
        <CampoContrasena
          etiqueta="Repetí la contraseña"
          autoComplete="new-password"
          required
          error={errors.confirmacionContrasena?.message}
          {...register("confirmacionContrasena", {
            required: "Repetí la contraseña.",
            validate: (valor) => valor === getValues("contrasena") || "Las contraseñas no coinciden.",
          })}
        />
        <CampoCasilla
          etiqueta="Acepto los términos de uso y la política de privacidad de mis datos personales."
          error={errors.aceptaTerminos?.message}
          {...register("aceptaTerminos")}
        />
        <Boton
          type="submit"
          anchoCompleto
          cargando={registrar.isPending}
          disabled={!aceptaTerminos}
        >
          Confirmar registro
        </Boton>
      </form>

      <p className="mt-6 text-center text-sm text-ink-soft">
        ¿Ya tenés cuenta?{" "}
        <Link href="/ingresar" className="font-semibold text-terracotta-text hover:underline">
          Ingresar
        </Link>
      </p>
    </>
  );
}
