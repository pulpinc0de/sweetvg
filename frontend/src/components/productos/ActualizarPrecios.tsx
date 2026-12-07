"use client";

import Link from "next/link";
import { useState } from "react";
import { leerCantidad } from "@/components/insumos/cantidades";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { Insignia } from "@/components/ui/Insignia";
import { useActualizarPrecios, useOpcionesDeProducto, useVistaPreviaDePrecios } from "@/hooks/useProductos";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type { DatosActualizacionDePrecios, VistaPreviaDePrecios } from "@/types/productos";

/** Actualizar Precios por Porcentaje: vista previa con redondeo y margen resultante, y confirmación. */
export function ActualizarPrecios() {
  const opciones = useOpcionesDeProducto();
  const vistaPrevia = useVistaPreviaDePrecios();
  const actualizar = useActualizarPrecios();
  const [categoriaId, setCategoriaId] = useState("");
  const [porcentaje, setPorcentaje] = useState("");
  const [vista, setVista] = useState<{
    datos: DatosActualizacionDePrecios;
    resultado: VistaPreviaDePrecios;
  } | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [error, setError] = useState<string | undefined>();
  const [hecho, setHecho] = useState<string | null>(null);

  const alFallar = (e: unknown) => {
    const errorDeApi = comoErrorDeApi(e);
    setError(errorDeApi.errores.porcentaje?.[0]);
    setErrores(errorDeApi.errores.porcentaje ? errorDeApi.erroresGenerales : errorDeApi.mensajes);
  };

  return (
    <section className="flex flex-col gap-6">
      <Link href="/panel/productos" className="text-sm font-semibold text-terracotta-text hover:underline">
        ← Volver a productos
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Actualizar precios por porcentaje</h1>
        <p className="text-ink-soft">
          Sube o baja de una vez el precio de venta de todo el catálogo o de una categoría. Primero mirás cómo
          quedan y después confirmás. Los pedidos y las ventas ya registrados conservan su precio.
        </p>
      </header>

      <form
        noValidate
        className="flex max-w-2xl flex-wrap items-end gap-4"
        onSubmit={(evento) => {
          evento.preventDefault();
          setHecho(null);
          setErrores([]);
          const valor = leerCantidad(porcentaje);
          if (valor === undefined || Number.isNaN(valor)) {
            setError("Ingresá un porcentaje. Para bajar los precios, usá un número negativo.");
            return;
          }
          setError(undefined);
          const datos = { porcentaje: valor, ...(categoriaId ? { categoriaId } : {}) };
          vistaPrevia.mutate(datos, {
            onSuccess: (resultado) => setVista({ datos, resultado }),
            onError: alFallar,
          });
        }}
      >
        <div className="min-w-56 flex-1">
          <CampoSeleccion
            etiqueta="Qué productos"
            value={categoriaId}
            disabled={!opciones.data}
            onChange={(evento) => {
              setCategoriaId(evento.target.value);
              setVista(null);
            }}
          >
            <option value="">Todo el catálogo</option>
            {(opciones.data?.categorias ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                Solo {c.nombre}
              </option>
            ))}
          </CampoSeleccion>
        </div>
        <div className="w-44">
          <CampoTexto
            etiqueta="Porcentaje"
            inputMode="decimal"
            placeholder="Por ejemplo: 10 o -5"
            value={porcentaje}
            error={error}
            onChange={(evento) => {
              setPorcentaje(evento.target.value);
              setVista(null);
            }}
          />
        </div>
        <Boton type="submit" variante="secundario" cargando={vistaPrevia.isPending}>
          Ver cómo quedan
        </Boton>
      </form>

      <Alerta tono="error" mensajes={errores} />
      {hecho && <Alerta tono="exito" mensajes={[hecho]} />}

      {vista && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-soft">
            {vista.resultado.porcentaje > 0 ? "Aumento" : "Baja"} del {Math.abs(vista.resultado.porcentaje)} %
            {vista.resultado.redondeo > 0
              ? `, redondeado a múltiplos de ${formatearPrecio(vista.resultado.redondeo)}`
              : ", sin redondeo"}
            .
          </p>
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Precios actuales y nuevos</caption>
              <thead className="bg-muted text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Producto
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Precio actual
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Precio nuevo
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Costo
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Margen resultante
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {vista.resultado.precios.map((p) => (
                  <tr key={`${p.producto}-${p.presentacion}`}>
                    <td className="px-4 py-3">
                      {p.producto} <span className="text-ink-soft">({p.presentacion})</span>
                    </td>
                    <td className="px-4 py-3">{formatearPrecio(p.precioActual)}</td>
                    <td className="px-4 py-3 font-semibold">{formatearPrecio(p.precioNuevo)}</td>
                    <td className="px-4 py-3">{p.costo === null ? "—" : formatearPrecio(p.costo)}</td>
                    <td className="px-4 py-3">
                      <span className="flex flex-wrap items-center gap-2">
                        {p.margenResultante === null
                          ? "—"
                          : `${p.margenResultante.toLocaleString("es-AR")} %`}
                        {p.debajoDelCosto && <Insignia tono="peligro">Debajo del costo</Insignia>}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <Boton onClick={() => setConfirmando(true)}>Confirmar actualización</Boton>
          </div>
        </div>
      )}

      <Dialogo
        abierto={confirmando}
        titulo="¿Actualizar los precios?"
        alCerrar={() => setConfirmando(false)}
        bloqueado={actualizar.isPending}
      >
        <p>
          Se van a cambiar {vista?.resultado.precios.length ?? 0} precios. El cambio queda en el historial de
          precios de cada producto.
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={() => setConfirmando(false)} disabled={actualizar.isPending}>
            Cancelar
          </Boton>
          <Boton
            cargando={actualizar.isPending}
            onClick={() =>
              vista &&
              actualizar.mutate(vista.datos, {
                onSuccess: (resultado) => {
                  setConfirmando(false);
                  setVista(null);
                  setPorcentaje("");
                  setHecho(`Se actualizaron ${resultado.precios.length} precios.`);
                },
                onError: (e) => {
                  setConfirmando(false);
                  alFallar(e);
                },
              })
            }
          >
            Actualizar precios
          </Boton>
        </div>
      </Dialogo>
    </section>
  );
}
