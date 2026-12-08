"use client";

import { Trash2 } from "lucide-react";
import Image from "next/image";
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { SelectorCantidad } from "@/components/carrito/SelectorCantidad";
import { NumberTicker } from "@/components/motion/number-ticker";
import { RetiroYPago } from "@/components/compras/RetiroYPago";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { PanelLateral } from "@/components/ui/PanelLateral";
import { useCarrito, useModificarCantidad, useQuitarDelCarrito } from "@/hooks/useCarrito";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type { ItemCarrito } from "@/types/carrito";

const IMAGEN_POR_DEFECTO = "/catalogo/sin-imagen.svg";

interface Control {
  abierto: boolean;
  abrir: () => void;
  cerrar: () => void;
}

const SIN_CARRITO: Control = { abierto: false, abrir: () => {}, cerrar: () => {} };
const ContextoDelCarrito = createContext<Control>(SIN_CARRITO);

/** Abrir y cerrar el carrito lateral desde cualquier pantalla de la tienda. */
export function useCarritoLateral(): Control {
  return useContext(ContextoDelCarrito);
}

/** Tiene el carrito lateral: se abre desde el botón del encabezado, o al entrar en `/carrito`. */
export function CarritoLateralProvider({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const abrir = useCallback(() => setAbierto(true), []);
  const cerrar = useCallback(() => setAbierto(false), []);
  const control = useMemo(() => ({ abierto, abrir, cerrar }), [abierto, abrir, cerrar]);

  return (
    <ContextoDelCarrito.Provider value={control}>
      {children}
      <PanelLateral abierto={abierto} titulo="Tu carrito" alCerrar={cerrar}>
        <ContenidoDelCarrito alSeguirMirando={cerrar} />
      </PanelLateral>
    </ContextoDelCarrito.Provider>
  );
}

/** Los productos del carrito, el total y la elección del retiro. Todo lo calcula el servidor. */
export function ContenidoDelCarrito({ alSeguirMirando }: { alSeguirMirando: () => void }) {
  const consulta = useCarrito();
  const [porSacar, setPorSacar] = useState<ItemCarrito | null>(null);

  if (consulta.isPending) return <Cargando texto="Cargando tu carrito…" />;
  if (consulta.isError) {
    return (
      <EstadoError mensajes={comoErrorDeApi(consulta.error).mensajes} alReintentar={() => void consulta.refetch()} />
    );
  }

  const carrito = consulta.data;
  if (carrito.items.length === 0) {
    return (
      <EstadoVacio
        titulo="Tu carrito está vacío"
        texto="Cuando agregues productos del catálogo, los vas a ver acá."
        accion={<Boton onClick={alSeguirMirando}>Seguir mirando productos</Boton>}
      />
    );
  }

  const hayAvisos = carrito.items.some((item) => item.aviso);
  return (
    <>
      <p className="-mt-3 text-ink-soft">
        {carrito.items.length} {carrito.items.length === 1 ? "presentación elegida" : "presentaciones elegidas"}
      </p>

      <ul aria-label="Productos del carrito" className="flex flex-col divide-y divide-border border-y border-border">
        {carrito.items.map((item) => (
          <FilaItem key={item.id} item={item} alPedirSacar={setPorSacar} />
        ))}
      </ul>

      <p className="flex items-baseline justify-between gap-3">
        <span className="text-lg font-semibold">
          Total
          <span className="ml-2 text-sm font-normal text-ink-soft">
            (<NumberTicker valor={carrito.cantidadTotal} /> {carrito.cantidadTotal === 1 ? "unidad" : "unidades"})
          </span>
        </span>
        <NumberTicker valor={carrito.total} formatear={formatearPrecio} className="font-serif text-3xl" />
      </p>

      {hayAvisos && (
        <p className="text-sm text-ink-soft">
          Revisá los productos marcados: hay que ajustarlos o sacarlos para poder comprar.
        </p>
      )}
      <RetiroYPago carrito={carrito} hayAvisos={hayAvisos} />

      <ConfirmarSacar item={porSacar} alCerrar={() => setPorSacar(null)} />
    </>
  );
}

function FilaItem({ item, alPedirSacar }: { item: ItemCarrito; alPedirSacar: (item: ItemCarrito) => void }) {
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
    <li className="flex gap-4 py-4">
      <Image
        src={item.imagen ?? IMAGEN_POR_DEFECTO}
        alt=""
        width={72}
        height={72}
        className="size-[72px] shrink-0 rounded-2xl bg-secondary object-cover"
        unoptimized
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-serif text-lg leading-tight">{item.nombre}</p>
            <p className="text-sm text-ink-soft">
              {item.presentacion} · {formatearPrecio(item.precioUnitario)}
            </p>
          </div>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => {
              modificar.reset();
              quitar.mutate(item.id);
            }}
            aria-label={`Eliminar ${etiqueta} del carrito`}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink hover:bg-secondary disabled:opacity-50"
          >
            <Trash2 aria-hidden="true" className="size-5" />
          </button>
        </div>
        {item.aviso && <p className="text-sm font-medium text-error">{item.aviso}</p>}
        {mensajeDeError && (
          <p role="alert" className="text-sm font-medium text-error">
            {mensajeDeError}
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <SelectorCantidad
            valor={item.cantidad}
            alCambiar={cambiarCantidad}
            etiqueta={etiqueta}
            minimo={0}
            deshabilitado={ocupado}
          />
          <NumberTicker valor={item.subtotal} formatear={formatearPrecio} className="font-semibold whitespace-nowrap" />
        </div>
      </div>
    </li>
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
            Con cantidad cero, <strong>{item.nombre}</strong> ({item.presentacion}) se saca del carrito.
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
