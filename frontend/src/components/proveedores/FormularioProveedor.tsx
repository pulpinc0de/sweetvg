"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoAreaDeTexto, CampoTexto } from "@/components/ui/Campo";
import { ConfirmarAccion, ResumenDeCambios, ResumenDeDatos } from "@/components/ui/ConfirmarAccion";
import { useModificarProveedor, useRegistrarProveedor } from "@/hooks/useProveedores";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type { DatosProveedor, ProveedorFicha } from "@/types/inventario";

const FORMATO_DE_CORREO = /^\S+@\S+\.\S+$/;
const CAMPOS = ["nombre", "contacto", "email", "telefono", "observaciones"] as const;

interface Props {
  /** Sin ficha es un alta; con ficha, la edición de ese proveedor. */
  ficha?: ProveedorFicha;
  alGuardar: (ficha: ProveedorFicha) => void;
  alCancelar: () => void;
}

/** Alta o edición de un proveedor. Las reglas (nombre y correo únicos) las valida el servidor. */
export function FormularioProveedor({ ficha, alGuardar, alCancelar }: Props) {
  const [generales, setGenerales] = useState<string[]>([]);
  const formulario = useForm<DatosProveedor>({
    defaultValues: {
      nombre: ficha?.nombre ?? "",
      contacto: ficha?.contacto ?? "",
      email: ficha?.email ?? "",
      telefono: ficha?.telefono ?? "",
      observaciones: ficha?.observaciones ?? "",
    },
  });
  const registrar = useRegistrarProveedor();
  const modificar = useModificarProveedor(ficha?.id ?? "");
  const guardando = registrar.isPending || modificar.isPending;
  const {
    register,
    formState: { errors },
  } = formulario;
  const [porGuardar, setPorGuardar] = useState<DatosProveedor | null>(null);

  function guardar(valores: DatosProveedor) {
    const opciones = {
      onSuccess: (guardado: ProveedorFicha) => {
        setPorGuardar(null);
        alGuardar(guardado);
      },
      onError: (error: unknown) => {
        setPorGuardar(null);
        setGenerales(aplicarErroresDelServidor(error, formulario.setError, CAMPOS));
      },
    };
    if (ficha) modificar.mutate(valores, opciones);
    else registrar.mutate(valores, opciones);
  }

  return (
    <form
      noValidate
      className="flex max-w-xl flex-col gap-4"
      onSubmit={formulario.handleSubmit((valores) => {
        setGenerales([]);
        setPorGuardar(valores);
      })}
    >
      <Alerta tono="error" mensajes={generales} />
      <CampoTexto
        etiqueta="Nombre o razón social"
        autoComplete="off"
        required
        error={errors.nombre?.message}
        {...register("nombre", {
          required: "Ingresá el nombre del proveedor.",
        })}
      />
      <CampoTexto
        etiqueta="Persona de contacto (opcional)"
        autoComplete="off"
        error={errors.contacto?.message}
        {...register("contacto")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          etiqueta="Correo electrónico"
          type="email"
          autoComplete="off"
          required
          ayuda="A este correo llegan las solicitudes de cotización."
          error={errors.email?.message}
          {...register("email", {
            required: "Ingresá el correo electrónico.",
            pattern: {
              value: FORMATO_DE_CORREO,
              message: "Ingresá un correo electrónico válido.",
            },
          })}
        />
        <CampoTexto
          etiqueta="Teléfono"
          type="tel"
          inputMode="numeric"
          autoComplete="off"
          required
          ayuda="Solo números, con el código de área."
          error={errors.telefono?.message}
          {...register("telefono", {
            required: "Ingresá el teléfono.",
            pattern: {
              value: /^\d+$/,
              message: "Ingresá solo números, sin espacios ni guiones.",
            },
          })}
        />
      </div>
      <CampoAreaDeTexto
        etiqueta="Observaciones (opcional)"
        ayuda="Comentarios comerciales o la dirección del depósito."
        maxLength={1000}
        error={errors.observaciones?.message}
        {...register("observaciones")}
      />
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" cargando={guardando}>
          {ficha ? "Guardar cambios" : "Guardar proveedor"}
        </Boton>
        <Boton variante="secundario" onClick={alCancelar} disabled={guardando}>
          Cancelar
        </Boton>
      </div>
      <ConfirmarAccion
        abierto={porGuardar !== null}
        titulo={ficha ? `¿Guardar los cambios de ${ficha.nombre}?` : "¿Guardar el proveedor?"}
        textoConfirmar={ficha ? "Sí, guardar cambios" : "Sí, guardar proveedor"}
        cargando={guardando}
        alConfirmar={() => porGuardar && guardar(porGuardar)}
        alCancelar={() => setPorGuardar(null)}
      >
        {porGuardar &&
          (ficha ? (
            <ResumenDeCambios
              filas={[
                ["Nombre", ficha.nombre, porGuardar.nombre.trim()],
                ["Contacto", ficha.contacto ?? "", porGuardar.contacto.trim()],
                ["Correo", ficha.email, porGuardar.email.trim()],
                ["Teléfono", ficha.telefono, porGuardar.telefono.trim()],
                ["Observaciones", ficha.observaciones ?? "", porGuardar.observaciones.trim()],
              ]}
            />
          ) : (
            <ResumenDeDatos
              filas={[
                ["Nombre", porGuardar.nombre.trim()],
                ["Contacto", porGuardar.contacto.trim()],
                ["Correo", porGuardar.email.trim()],
                ["Teléfono", porGuardar.telefono.trim()],
                ["Observaciones", porGuardar.observaciones.trim()],
              ]}
            />
          ))}
      </ConfirmarAccion>
    </form>
  );
}
