"use client";

import Link from "next/link";
import { useState } from "react";
import { SelectorCantidad } from "@/components/carrito/SelectorCantidad";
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
 * Cantidad y botón "Agregar al carrito" de una presentación del catálogo. La cantidad arranca en 0
 * (no hay nada elegido todavía) y vuelve a 0 después de agregar, para que no parezca que ya hay
 * una unidad en el carrito.
 */
export function AgregarAlCarrito({ modalidadId, etiqueta, disponible }: Props) {
  const [cantidad, setCantidad] = useState(0);
  const agregar = useAgregarAlCarrito();
  const error = agregar.error ? comoErrorDeApi(agregar.error) : null;
  const mensajeDeError = error ? (error.errores.cantidad?.[0] ?? error.mensajes[0]) : null;

  return (
    <div className="flex flex-col gap-2 pb-3">
      <div className="flex flex-wrap items-center gap-2">
        <SelectorCantidad
          valor={cantidad}
          alCambiar={(nueva) => {
            agregar.reset();
            setCantidad(nueva);
          }}
          etiqueta={etiqueta}
          minimo={0}
          deshabilitado={!disponible || agregar.isPending}
        />
        <Boton
          disabled={!disponible || cantidad < 1}
          cargando={agregar.isPending}
          onClick={() => agregar.mutate({ modalidadId, cantidad }, { onSuccess: () => setCantidad(0) })}
          aria-label={`Agregar al carrito: ${etiqueta}`}
        >
          Agregar al carrito
        </Boton>
      </div>
      {agregar.isSuccess && (
        <p role="status" className="text-sm font-medium text-ok">
          Producto agregado al carrito.{" "}
          <Link href="/carrito" className="underline">
            Ver carrito
          </Link>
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
