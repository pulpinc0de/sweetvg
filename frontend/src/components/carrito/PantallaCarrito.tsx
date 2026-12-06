"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { SelectorCantidad } from "@/components/carrito/SelectorCantidad";
import { RetiroYPago } from "@/components/compras/RetiroYPago";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useCarrito, useModificarCantidad, useQuitarDelCarrito } from "@/hooks/useCarrito";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type { ItemCarrito } from "@/types/carrito";

const IMAGEN_POR_DEFECTO = "/catalogo/sin-imagen.svg";

/** Carrito del cliente: cada producto con su precio, cantidad y subtotal, y el total. Todo lo calcula el servidor. */
export function PantallaCarrito() {
  const consulta = useCarrito();
  const [porSacar, setPorSacar] = useState<ItemCarrito | null>(null);

  if (consulta.isPending) return <Cargando texto="Cargando tu carrito…" />;

  if (consulta.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  }

  const carrito = consulta.data;

  return (
    <section aria-labelledby="titulo-carrito" className="flex flex-col gap-6">
      <h1 id="titulo-carrito" className="font-serif text-3xl">
        Tu carrito
      </h1>

      {carrito.items.length === 0 ? (
        <EstadoVacio
          titulo="Tu carrito está vacío"
          texto="Cuando agregues productos del catálogo, los vas a ver acá."
          accion={
            <Link
              href="/"
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-terracotta px-5 py-2 text-sm font-semibold text-white hover:bg-terracotta-dark"
            >
              Ver productos
            </Link>
          }
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Productos del carrito</caption>
              <thead className="bg-muted text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Producto
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Precio unitario
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Cantidad
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody>
                {carrito.items.map((item) => (
                  <FilaItem key={item.id} item={item} alPedirSacar={setPorSacar} />
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-input bg-muted">
                  <th scope="row" colSpan={3} className="px-4 py-4 text-right text-base font-semibold">
                    Total
                    <span className="ml-2 text-sm font-normal text-ink-soft">
                      ({carrito.cantidadTotal} {carrito.cantidadTotal === 1 ? "unidad" : "unidades"})
                    </span>
                  </th>
                  <td className="px-4 py-4 text-right font-serif text-2xl">
                    {formatearPrecio(carrito.total)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {carrito.items.some((item) => item.aviso) && (
            <p className="text-sm text-ink-soft">
              Revisá los productos marcados: hay que ajustarlos o sacarlos para poder comprar.
            </p>
          )}
          <RetiroYPago carrito={carrito} hayAvisos={carrito.items.some((item) => item.aviso)} />
        </>
      )}

      <ConfirmarSacar item={porSacar} alCerrar={() => setPorSacar(null)} />
    </section>
  );
}

function FilaItem({
  item,
  alPedirSacar,
}: {
  item: ItemCarrito;
  alPedirSacar: (item: ItemCarrito) => void;
}) {
  const modificar = useModificarCantidad();
  const quitar = useQuitarDelCarrito();
  const ocupado = modificar.isPending || quitar.isPending;
  const error = modificar.error ?? quitar.error;
  const mensajeDeError = error
    ? (comoErrorDeApi(error).errores.cantidad?.[0] ?? comoErrorDeApi(error).mensajes[0])
    : null;
  const etiqueta = `${item.nombre}, ${item.presentacion}`;

  function cambiarCantidad(cantidad: number) {
    modificar.reset();
    quitar.reset();
    // Llegar a cero equivale a sacar el producto: se pregunta antes.
    if (cantidad <= 0) alPedirSacar(item);
    else modificar.mutate({ itemId: item.id, cantidad });
  }

  return (
    <tr className="border-t border-border align-top">
      <td className="px-4 py-4">
        <div className="flex gap-3">
          <Image
            src={item.imagen ?? IMAGEN_POR_DEFECTO}
            alt=""
            width={72}
            height={54}
            className="h-[54px] w-[72px] shrink-0 rounded-xl bg-muted object-cover"
            unoptimized
          />
          <div className="flex flex-col gap-1">
            <span className="font-semibold">{item.nombre}</span>
            <span className="text-ink-soft">{item.presentacion}</span>
            {item.aviso && (
              <span className="font-medium text-error">{item.aviso}</span>
            )}
            {mensajeDeError && (
              <span role="alert" className="font-medium text-error">
                {mensajeDeError}
              </span>
            )}
          </div>
        </div>
      </td>
      <td className="px-4 py-4 text-right whitespace-nowrap">{formatearPrecio(item.precioUnitario)}</td>
      <td className="px-4 py-4">
        <div className="flex flex-col items-start gap-1">
          <SelectorCantidad
            valor={item.cantidad}
            alCambiar={cambiarCantidad}
            etiqueta={etiqueta}
            minimo={0}
            deshabilitado={ocupado}
          />
          <Boton
            variante="texto"
            className="min-h-0 py-1 text-sm"
            cargando={quitar.isPending}
            disabled={ocupado}
            onClick={() => {
              modificar.reset();
              quitar.mutate(item.id);
            }}
            aria-label={`Eliminar ${etiqueta} del carrito`}
          >
            Eliminar
          </Boton>
        </div>
      </td>
      <td className="px-4 py-4 text-right font-semibold whitespace-nowrap">
        {formatearPrecio(item.subtotal)}
      </td>
    </tr>
  );
}

function ConfirmarSacar({ item, alCerrar }: { item: ItemCarrito | null; alCerrar: () => void }) {
  const quitar = useQuitarDelCarrito();
  const error = quitar.error ? comoErrorDeApi(quitar.error) : null;

  return (
    <Dialogo
      abierto={item !== null}
      titulo="¿Sacar este producto del carrito?"
      alCerrar={() => {
        quitar.reset();
        alCerrar();
      }}
      bloqueado={quitar.isPending}
    >
      {item && (
        <>
          <p>
            Con cantidad cero, <strong>{item.nombre}</strong> ({item.presentacion}) se saca del
            carrito.
          </p>
          {error && (
            <p role="alert" className="text-sm font-medium text-error">
              {error.mensajes[0]}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <Boton variante="secundario" onClick={alCerrar} disabled={quitar.isPending}>
              No, dejarlo
            </Boton>
            <Boton
              variante="peligro"
              cargando={quitar.isPending}
              onClick={() => quitar.mutate(item.id, { onSuccess: alCerrar })}
            >
              Sí, sacarlo
            </Boton>
          </div>
        </>
      )}
    </Dialogo>
  );
}
