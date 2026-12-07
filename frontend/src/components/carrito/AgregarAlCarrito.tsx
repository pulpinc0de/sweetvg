"use client";

import { ShoppingBag } from "lucide-react";
import { useCarritoLateral } from "@/components/carrito/CarritoLateral";
import { Boton } from "@/components/ui/Boton";
import { useAgregarAlCarrito } from "@/hooks/useCarrito";
import { comoErrorDeApi } from "@/lib/errores";

interface Props {
  modalidadId: string;
  /** Producto y presentación, para los lectores de pantalla (por ejemplo, "Chocotorta, Entera"). */
  etiqueta: string;
  /** Si el servidor informa que no hay stock, no se puede agregar. */
  disponible: boolean;
}

/**
 * Botón "Agregar al carrito" de una presentación del catálogo: suma una unidad. La cantidad se
 * ajusta después en el carrito. Hay que volver a elegir la presentación para que no quede
 * el aviso de la anterior (la card le cambia la `key`).
 */
export function AgregarAlCarrito({ modalidadId, etiqueta, disponible }: Props) {
  const agregar = useAgregarAlCarrito();
  const { abrir } = useCarritoLateral();
  const error = agregar.error ? comoErrorDeApi(agregar.error) : null;
  const mensajeDeError = error ? (error.errores.cantidad?.[0] ?? error.mensajes[0]) : null;

  return (
    <div className="flex flex-col gap-2">
      <Boton
        anchoCompleto
        disabled={!disponible}
        cargando={agregar.isPending}
        onClick={() => agregar.mutate({ modalidadId, cantidad: 1 })}
        aria-label={`Agregar al carrito: ${etiqueta}`}
      >
        <ShoppingBag aria-hidden="true" className="size-4" />
        Agregar al carrito
      </Boton>
      {agregar.isSuccess && (
        <p role="status" className="text-sm font-medium text-ok">
          Producto agregado al carrito.{" "}
          <button type="button" onClick={abrir} className="underline">
            Ver carrito
          </button>
        </p>
      )}
      {mensajeDeError && (
        <p role="alert" className="text-sm font-medium text-error">
          {mensajeDeError}
        </p>
      )}
    </div>
  );
}
