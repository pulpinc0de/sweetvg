"use client";

import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useCategorias } from "@/hooks/useCategorias";
import { comoErrorDeApi } from "@/lib/errores";
import type { CategoriaProducto } from "@/types/productos";
import { DialogoCategoria } from "./DialogoCategoria";

/** Las categorías del catálogo: crear y modificar nombre y descripción. Solo el Administrador. */
export function Categorias() {
  const consulta = useCategorias();
  // null: cerrado; "nueva": crear; una categoría: modificarla.
  const [editando, setEditando] = useState<CategoriaProducto | "nueva" | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  let contenido;
  if (consulta.isPending) {
    contenido = <Cargando texto="Cargando las categorías…" />;
  } else if (consulta.isError) {
    contenido = (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  } else if (consulta.data.length === 0) {
    contenido = (
      <EstadoVacio
        titulo="Todavía no hay categorías"
        texto="Creá la primera para poder registrar productos."
        accion={<Boton onClick={() => setEditando("nueva")}>Nueva categoría</Boton>}
      />
    );
  } else {
    contenido = (
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Categorías del catálogo</caption>
          <thead className="bg-muted text-ink-soft">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Categoría
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Descripción
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Productos
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {consulta.data.map((categoria) => (
              <tr key={categoria.id} className="hover:bg-secondary">
                <td className="px-4 py-3 font-semibold">{categoria.nombre}</td>
                <td className="px-4 py-3 text-ink-soft">{categoria.descripcion ?? "Sin descripción"}</td>
                <td className="px-4 py-3">{categoria.cantidadProductos}</td>
                <td className="px-4 py-3 text-right">
                  <Boton
                    variante="texto"
                    aria-label={`Modificar ${categoria.nombre}`}
                    onClick={() => setEditando(categoria)}
                  >
                    Modificar
                  </Boton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-serif text-3xl">Categorías de producto</h1>
          <p className="text-ink-soft">
            Agrupan el catálogo (tortas, tartas, cajas dulces…). Todo producto pertenece a una categoría.
          </p>
        </div>
        <Boton
          onClick={() => {
            setAviso(null);
            setEditando("nueva");
          }}
        >
          Nueva categoría
        </Boton>
      </header>
      {aviso && <Alerta tono="exito">{aviso}</Alerta>}
      {contenido}
      <DialogoCategoria
        abierto={editando !== null}
        categoria={editando === "nueva" ? null : editando}
        alCerrar={() => setEditando(null)}
        alGuardar={(guardada) =>
          setAviso(
            editando === "nueva"
              ? `Se creó la categoría «${guardada.nombre}».`
              : `Se guardaron los cambios de «${guardada.nombre}».`,
          )
        }
      />
    </section>
  );
}
