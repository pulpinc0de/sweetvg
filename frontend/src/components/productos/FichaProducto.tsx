"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { formatearCantidad } from "@/components/insumos/cantidades";
import { Alerta } from "@/components/ui/Alerta";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useProducto } from "@/hooks/useProductos";
import { comoErrorDeApi } from "@/lib/errores";
import { comoTexto } from "@/lib/formularios";
import type { ProductoFicha } from "@/types/productos";
import { AccionesDeProducto } from "./AccionesDeProducto";
import { FormularioProducto } from "./FormularioProducto";
import { ImagenesDeProducto } from "./ImagenesDeProducto";
import { PanelDeCostos } from "./PanelDeCostos";

const VOLVER = (
  <Link href="/panel/productos" className="text-sm font-semibold text-terracotta-text hover:underline">
    ← Volver a productos
  </Link>
);

export function FichaProductoPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <FichaProducto id={id} />;
}

/** La ficha técnica del producto: datos, receta o componentes, y costos actuales. */
export function FichaProducto({ id }: { id: string }) {
  const consulta = useProducto(id);
  const recienCreado = useSearchParams().get("alta") === "1";
  const [editando, setEditando] = useState(false);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [advertencias, setAdvertencias] = useState<string[]>([]);

  if (consulta.isPending) return <Cargando texto="Cargando la ficha…" />;
  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <div className="flex flex-col gap-4">
        {VOLVER}
        {error.status === 404 ? (
          <EstadoVacio titulo="No encontramos este producto" texto="Buscalo de nuevo desde el listado." />
        ) : (
          <EstadoError
            mensajes={error.mensajes}
            alReintentar={error.status === 403 ? undefined : () => void consulta.refetch()}
          />
        )}
      </div>
    );
  }

  const ficha = consulta.data;
  return (
    <section className="flex flex-col gap-6">
      {VOLVER}
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl">{ficha.nombre}</h1>
        <Insignia tono={ficha.activo ? "ok" : "apagado"}>{ficha.activo ? "Activo" : "Inactivo"}</Insignia>
        {ficha.costos.presentaciones[0]?.id && (
          <Link
            href={`/panel/historico-precios?presentacion=${ficha.costos.presentaciones[0].id}`}
            className="text-sm font-semibold text-terracotta-text hover:underline"
          >
            Ver histórico de precios
          </Link>
        )}
      </header>
      {recienCreado && avisos.length === 0 && <Alerta tono="exito" mensajes={["El producto se registró."]} />}
      <Alerta tono="exito" mensajes={avisos} />
      <Alerta tono="info" mensajes={advertencias} />

      {editando ? (
        <FormularioProducto
          ficha={ficha}
          alCancelar={() => setEditando(false)}
          alGuardar={(guardado) => {
            setEditando(false);
            setAvisos(["Los cambios se guardaron."]);
            setAdvertencias(guardado.advertencias);
          }}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <div className="flex min-w-0 flex-col gap-6">
            <Datos ficha={ficha} />
            <AccionesDeProducto
              ficha={ficha}
              alModificar={() => {
                setAvisos([]);
                setAdvertencias([]);
                setEditando(true);
              }}
              alTerminar={(mensaje) => {
                setAdvertencias([]);
                setAvisos([mensaje]);
              }}
            />
            {ficha.tipoProducto === "Elaborado" ? <Receta ficha={ficha} /> : <Componentes ficha={ficha} />}
            <ImagenesDeProducto ficha={ficha} />
          </div>
          <aside className="lg:sticky lg:top-4 lg:self-start">
            <PanelDeCostos costos={ficha.costos} />
          </aside>
        </div>
      )}
    </section>
  );
}

function Datos({ ficha }: { ficha: ProductoFicha }) {
  const datos: [string, string][] = [
    ["Categoría", ficha.categoria.nombre],
    [
      "Se vende",
      [ficha.vendeEnVidriera && "en la vidriera", ficha.vendeEnMesaDulce && "como mesa dulce"]
        .filter(Boolean)
        .join(" y "),
    ],
    ["Tipo", ficha.tipoProducto === "Elaborado" ? "Se elabora con una receta" : "Caja o pack"],
    ["Unidad base", ficha.unidadBase],
    ["Gastos indirectos", `${ficha.porcentajeGastosIndirectos} %`],
    ["Margen", `${ficha.porcentajeMargen} %`],
    ["Descripción", comoTexto(ficha.descripcion, "Sin descripción")],
  ];
  return (
    <dl className="grid gap-x-6 gap-y-3 rounded-2xl border border-border bg-muted p-5 sm:grid-cols-[10rem_1fr]">
      {datos.map(([titulo, valor]) => (
        <div key={titulo} className="contents">
          <dt className="text-sm font-semibold text-ink-soft">{titulo}</dt>
          <dd className="whitespace-pre-line break-words">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function Receta({ ficha }: { ficha: ProductoFicha }) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-receta">
      <h2 id="titulo-receta" className="font-serif text-2xl">
        Receta
      </h2>
      {ficha.escalas.length === 0 ? (
        <p className="text-ink-soft">Todavía no tiene receta. Modificá el producto para cargarla.</p>
      ) : (
        <>
          {ficha.descripcionElaboracion && (
            <p className="whitespace-pre-line">{ficha.descripcionElaboracion}</p>
          )}
          {ficha.escalas.map((escala) => (
            <details
              key={escala.unidadesRinde}
              open={escala.esReferencia}
              className="rounded-2xl border border-border p-4"
            >
              <summary className="cursor-pointer font-semibold">
                Rinde {escala.unidadesRinde} {ficha.unidadBase} · {escala.tiempoElaboracionHoras} h
                {escala.esReferencia ? " · referencia para el costo" : ""}
              </summary>
              <ul className="mt-2 flex flex-col gap-1 text-sm">
                {escala.insumos.map((linea) => (
                  <li key={linea.insumo.id}>
                    {formatearCantidad(linea.cantidad, linea.unidad.sigla)} de {linea.insumo.nombre}
                    {!linea.insumo.activo && " (dado de baja)"}
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </>
      )}
    </section>
  );
}

function Componentes({ ficha }: { ficha: ProductoFicha }) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-componentes">
      <h2 id="titulo-componentes" className="font-serif text-2xl">
        Qué lleva
      </h2>
      <ul className="flex flex-col gap-1">
        {ficha.componentes.map((c) => (
          <li key={c.producto.id}>
            {c.cantidad} {c.producto.unidadBase} de {c.producto.nombre}
            {!c.producto.activo && " (inactivo)"}
          </li>
        ))}
        {ficha.insumosAdicionales.map((linea) => (
          <li key={linea.insumo.id}>
            {formatearCantidad(linea.cantidad, linea.unidad.sigla)} de {linea.insumo.nombre}
          </li>
        ))}
      </ul>
    </section>
  );
}
