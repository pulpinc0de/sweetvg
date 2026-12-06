"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TarjetaProducto } from "@/components/catalogo/TarjetaProducto";
import { Boton } from "@/components/ui/Boton";
import { CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useCatalogo } from "@/hooks/useCatalogo";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import type { FiltrosCatalogo } from "@/types/catalogo";

const ESPERA_AL_ESCRIBIR_MS = 300;

const CHIP_BASE =
  "min-h-11 rounded-full border px-5 py-2 text-sm font-semibold transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50";
const CHIP_ACTIVO = "border-primary bg-primary text-primary-foreground";
const CHIP_INACTIVO = "border-input bg-card text-ink hover:bg-secondary";

/** Catálogo de la tienda: lo ve cualquiera, con búsqueda y filtro por categoría resueltos por el servidor. */
export function CatalogoTienda() {
  const [escrito, setEscrito] = useState("");
  const [filtros, setFiltros] = useState<FiltrosCatalogo>({ busqueda: "", categoriaId: "" });

  // La búsqueda se envía al servidor cuando se deja de escribir un instante.
  useEffect(() => {
    const espera = setTimeout(() => {
      setFiltros((actuales) =>
        actuales.busqueda === escrito ? actuales : { ...actuales, busqueda: escrito },
      );
    }, ESPERA_AL_ESCRIBIR_MS);
    return () => clearTimeout(espera);
  }, [escrito]);

  const sesion = useSesion();
  // Se espera a saber si hay sesión: de eso depende que lleguen los precios.
  const consulta = useCatalogo(filtros, sesion.data?.id ?? null, !sesion.isPending);
  // Solo un cliente con sesión compra; el servidor lo vuelve a controlar en cada pedido.
  const puedeComprar = sesion.data?.rol === "Cliente";
  const esVisitante = !sesion.isPending && sesion.data === null;
  const hayFiltros = filtros.busqueda.trim() !== "" || filtros.categoriaId !== "";

  function quitarFiltros() {
    setEscrito("");
    setFiltros({ busqueda: "", categoriaId: "" });
  }

  if (sesion.isPending || consulta.isPending) return <Cargando texto="Cargando el catálogo…" />;

  if (consulta.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  }

  const { categorias, categoriasDisponibles } = consulta.data;

  // Sin ningún producto activo en el catálogo no hay nada para buscar ni filtrar.
  if (!hayFiltros && categorias.length === 0) {
    return <EstadoVacio titulo="No hay productos disponibles para mostrar en este momento." />;
  }

  return (
    <section aria-labelledby="titulo-catalogo" className="flex flex-col gap-6">
      <h2 id="titulo-catalogo" className="font-serif text-3xl">
        Nuestros productos
      </h2>

      {esVisitante && (
        <p className="text-ink-soft">
          Para ver precios y disponibilidad y para comprar,{" "}
          <Link href="/ingresar" className="font-semibold text-terracotta-text underline">
            ingresá
          </Link>{" "}
          o{" "}
          <Link href="/registro" className="font-semibold text-terracotta-text underline">
            creá tu cuenta
          </Link>
          .
        </p>
      )}

      <CampoTexto
        etiqueta="Buscar un producto"
        type="search"
        value={escrito}
        onChange={(evento) => setEscrito(evento.target.value)}
        placeholder="Por ejemplo: chocotorta"
      />

      <div role="group" aria-label="Filtrar por categoría" className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={filtros.categoriaId === ""}
          className={`${CHIP_BASE} ${filtros.categoriaId === "" ? CHIP_ACTIVO : CHIP_INACTIVO}`}
          onClick={() => setFiltros({ ...filtros, categoriaId: "" })}
        >
          Todas
        </button>
        {categoriasDisponibles.map((categoria) => (
          <button
            key={categoria.id}
            type="button"
            aria-pressed={filtros.categoriaId === categoria.id}
            className={`${CHIP_BASE} ${
              filtros.categoriaId === categoria.id ? CHIP_ACTIVO : CHIP_INACTIVO
            }`}
            onClick={() => setFiltros({ ...filtros, categoriaId: categoria.id })}
          >
            {categoria.nombre}
          </button>
        ))}
      </div>

      {categorias.length === 0 ? (
        <EstadoVacio
          titulo="No encontramos productos"
          texto="Ningún producto coincide con lo que buscaste. Probá con otra palabra o quitá los filtros."
          accion={
            <Boton variante="secundario" onClick={quitarFiltros}>
              Quitar filtros
            </Boton>
          }
        />
      ) : (
        <div className="flex flex-col gap-10" aria-busy={consulta.isFetching}>
          {categorias.map((categoria) => (
            <section
              key={categoria.id}
              aria-labelledby={`categoria-${categoria.id}`}
              className="flex flex-col gap-4"
            >
              <header className="flex flex-col gap-1">
                <h3 id={`categoria-${categoria.id}`} className="flex items-center gap-3 font-serif text-2xl">
                  <span aria-hidden="true" className="h-6 w-1 rounded-full bg-oliva" />
                  {categoria.nombre}
                </h3>
                {categoria.descripcion && (
                  <p className="text-ink-soft">{categoria.descripcion}</p>
                )}
              </header>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {categoria.productos.map((producto) => (
                  <TarjetaProducto key={producto.id} producto={producto} puedeComprar={puedeComprar} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
