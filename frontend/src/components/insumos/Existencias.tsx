"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useExistenciasInsumos, useExistenciasVidriera } from "@/hooks/useInsumos";
import { comoErrorDeApi } from "@/lib/errores";
import type { ExistenciaInsumo, ExistenciaProducto, Semaforo } from "@/types/inventario";
import { formatearCantidad } from "./cantidades";

const ESPERA_AL_ESCRIBIR_MS = 300;

type Pestana = "productos" | "insumos";

const COLOR: Record<Semaforo, { tono: "peligro" | "aviso" | "ok" | "apagado"; texto: string }> = {
  Rojo: { tono: "peligro", texto: "Bajo el mínimo" },
  Amarillo: { tono: "aviso", texto: "Reponer pronto" },
  Verde: { tono: "ok", texto: "Bien" },
  SinUmbral: { tono: "apagado", texto: "Sin umbral" },
};

/** Consultar Existencias: el stock de la vidriera y el de los insumos, con su semáforo. */
export function Existencias() {
  const [pestana, setPestana] = useState<Pestana>("productos");
  const [escrito, setEscrito] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [semaforo, setSemaforo] = useState("");

  useEffect(() => {
    const espera = setTimeout(() => setBusqueda(escrito), ESPERA_AL_ESCRIBIR_MS);
    return () => clearTimeout(espera);
  }, [escrito]);

  const cambiarPestana = (nueva: Pestana) => {
    setPestana(nueva);
    setSemaforo("");
  };

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Existencias</h1>
        <p className="text-ink-soft">
          El stock de la vidriera y del depósito. Primero aparece lo que hay que reponer.
        </p>
      </header>

      <div role="tablist" aria-label="Qué existencias ver" className="flex gap-2 border-b border-border">
        {(
          [
            ["productos", "Productos terminados"],
            ["insumos", "Materias primas"],
          ] as const
        ).map(([valor, texto]) => (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={pestana === valor}
            onClick={() => cambiarPestana(valor)}
            className={`min-h-11 rounded-t-lg px-4 py-2 font-semibold ${
              pestana === valor
                ? "border-b-2 border-terracotta text-terracotta-text"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            {texto}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_14rem]">
        <CampoTexto
          etiqueta="Buscar por nombre"
          type="search"
          value={escrito}
          onChange={(evento) => setEscrito(evento.target.value)}
        />
        <CampoSeleccion
          etiqueta="Estado"
          value={semaforo}
          onChange={(evento) => setSemaforo(evento.target.value)}
        >
          <option value="">Todos</option>
          {pestana === "productos" ? (
            <>
              <option value="Rojo">Sin stock</option>
              <option value="Verde">Con stock</option>
            </>
          ) : (
            <>
              <option value="Rojo">Bajo el mínimo</option>
              <option value="Amarillo">Reponer pronto</option>
              <option value="Verde">Bien</option>
              <option value="SinUmbral">Sin umbral</option>
            </>
          )}
        </CampoSeleccion>
      </div>

      {pestana === "productos" ? (
        <ProductosTerminados busqueda={busqueda} semaforo={semaforo} />
      ) : (
        <MateriasPrimas busqueda={busqueda} semaforo={semaforo} />
      )}
    </section>
  );
}

function Vacio({ hayFiltros }: { hayFiltros: boolean }) {
  return hayFiltros ? (
    <EstadoVacio
      titulo="No se encontraron elementos con esos criterios"
      texto="Probá con otra búsqueda o estado."
    />
  ) : (
    <EstadoVacio
      titulo="No hay elementos para mostrar"
      texto="Todavía no hay nada cargado en esta pestaña."
    />
  );
}

function ProductosTerminados({ busqueda, semaforo }: { busqueda: string; semaforo: string }) {
  const consulta = useExistenciasVidriera(busqueda, semaforo);
  if (consulta.isPending) return <Cargando texto="Cargando el stock de la vidriera…" />;
  if (consulta.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  }
  if (consulta.data.length === 0) return <Vacio hayFiltros={busqueda.trim() !== "" || semaforo !== ""} />;
  return (
    <ul className="flex flex-col gap-2" aria-busy={consulta.isFetching}>
      {consulta.data.map((producto) => (
        <FilaProducto key={producto.id} producto={producto} />
      ))}
    </ul>
  );
}

function FilaProducto({ producto }: { producto: ExistenciaProducto }) {
  const desglose = producto.desglose.map((d) => `${d.cantidad} × ${d.presentacion}`).join(" y ");
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-4">
      <div className="flex flex-col">
        <span className="font-semibold">{producto.nombre}</span>
        <span className="text-sm text-ink-soft">
          {producto.categoria}
          {producto.esCompuesto ? " · se arma con otros productos" : ""}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm">
          {producto.esCompuesto
            ? `Se pueden armar ${producto.stock}`
            : `${producto.stock} ${producto.unidadBase}`}
          {desglose && !producto.esCompuesto ? <span className="text-ink-soft"> ({desglose})</span> : null}
        </span>
        <Insignia tono={producto.semaforo === "Rojo" ? "peligro" : "ok"}>
          {producto.semaforo === "Rojo" ? "Sin stock" : "Con stock"}
        </Insignia>
      </div>
    </li>
  );
}

function MateriasPrimas({ busqueda, semaforo }: { busqueda: string; semaforo: string }) {
  const consulta = useExistenciasInsumos(busqueda, semaforo);
  if (consulta.isPending) return <Cargando texto="Cargando el stock del depósito…" />;
  if (consulta.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  }
  if (consulta.data.length === 0) return <Vacio hayFiltros={busqueda.trim() !== "" || semaforo !== ""} />;
  return (
    <ul className="flex flex-col gap-2" aria-busy={consulta.isFetching}>
      {consulta.data.map((insumo) => (
        <FilaInsumo key={insumo.id} insumo={insumo} />
      ))}
    </ul>
  );
}

function FilaInsumo({ insumo }: { insumo: ExistenciaInsumo }) {
  const color = COLOR[insumo.semaforo];
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-4">
      <div className="flex flex-col">
        <Link
          href={`/panel/insumos/${insumo.id}`}
          className="font-semibold text-terracotta-text hover:underline"
        >
          {insumo.nombre}
        </Link>
        <span className="text-sm text-ink-soft">
          Mínimo: {formatearCantidad(insumo.stockMinimo, insumo.unidad, "sin configurar")}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold">{formatearCantidad(insumo.stockActual, insumo.unidad)}</span>
        <Insignia tono={color.tono}>{color.texto}</Insignia>
        {(insumo.tieneLotesVencidos || insumo.tieneLotesPorVencer) && (
          <Link
            href={`/panel/lotes-por-vencer`}
            className={`text-sm font-semibold hover:underline ${insumo.tieneLotesVencidos ? "text-error" : "text-amber-text"}`}
          >
            {insumo.tieneLotesVencidos ? "Tiene lotes vencidos" : "Tiene lotes por vencer"}
          </Link>
        )}
      </div>
    </li>
  );
}
