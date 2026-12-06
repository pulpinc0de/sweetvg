"use client";

import { useState } from "react";
import { formatearCantidad } from "@/components/insumos/cantidades";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useExistenciasVidriera } from "@/hooks/useInsumos";
import {
  type ProduccionCalculada,
  type ProductoParaProducir,
  type ResultadoDeStock,
  useCalcularProduccion,
  useProductosParaProducir,
  useRegistrarMerma,
  useRegistrarProduccion,
} from "@/hooks/useVidriera";
import { comoErrorDeApi } from "@/lib/errores";

type Pestana = "produccion" | "merma";

const describirStock = (resultado: ResultadoDeStock, unidadBase: string) => {
  const desglose = resultado.desglose.map((d) => `${d.cantidad} × ${d.presentacion}`).join(" y ");
  return `Ahora hay ${resultado.stockNuevo} ${unidadBase}${desglose ? ` (${desglose})` : ""}.`;
};

/** Registrar Producción de Vidriera y Registrar Merma de Vidriera. */
export function Vidriera() {
  const [pestana, setPestana] = useState<Pestana>("produccion");
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Vidriera</h1>
        <p className="text-ink-soft">
          Registrá lo que se elaboró para la vitrina (descuenta los insumos de la receta) o lo que se perdió
          sin venderse.
        </p>
      </header>
      <div role="tablist" aria-label="Qué registrar" className="flex gap-2 border-b border-border">
        {(
          [
            ["produccion", "Registrar producción"],
            ["merma", "Registrar merma"],
          ] as const
        ).map(([valor, texto]) => (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={pestana === valor}
            onClick={() => setPestana(valor)}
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
      {pestana === "produccion" ? <RegistrarProduccion /> : <RegistrarMerma />}
    </section>
  );
}

function RegistrarProduccion() {
  const productos = useProductosParaProducir();
  if (productos.isPending) return <Cargando texto="Cargando los productos…" />;
  if (productos.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(productos.error).mensajes}
        alReintentar={() => void productos.refetch()}
      />
    );
  }
  if (productos.data.length === 0) {
    return (
      <EstadoVacio
        titulo="No hay productos para elaborar"
        texto="Solo se registra la producción de productos activos de la vidriera que tienen receta."
      />
    );
  }
  return <FormularioProduccion productos={productos.data} />;
}

function FormularioProduccion({ productos }: { productos: ProductoParaProducir[] }) {
  const calcular = useCalcularProduccion();
  const registrar = useRegistrarProduccion();
  const [productoId, setProductoId] = useState("");
  const [escalaId, setEscalaId] = useState("");
  const [tandas, setTandas] = useState("1");
  const [calculo, setCalculo] = useState<ProduccionCalculada | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [hecho, setHecho] = useState<string[]>([]);
  const [avisos, setAvisos] = useState<string[]>([]);

  const producto = productos.find((p) => p.id === productoId);
  const cantidad = Number(tandas);
  const tandasValidas = /^\d+$/.test(tandas.trim()) && cantidad > 0;
  const reiniciar = () => {
    setCalculo(null);
    setErrores([]);
  };

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Alerta tono="exito" mensajes={hecho} />
      <Alerta tono="error" mensajes={avisos} />
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem_8rem]">
        <CampoSeleccion
          etiqueta="Producto elaborado"
          value={productoId}
          onChange={(evento) => {
            const elegido = productos.find((p) => p.id === evento.target.value);
            setProductoId(evento.target.value);
            setEscalaId(elegido?.escalas[0]?.id ?? "");
            setHecho([]);
            setAvisos([]);
            reiniciar();
          }}
        >
          <option value="">Elegí un producto</option>
          {productos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre} (hay {p.stock} {p.unidadBase})
            </option>
          ))}
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta="Escala"
          value={escalaId}
          disabled={!producto}
          onChange={(evento) => {
            setEscalaId(evento.target.value);
            reiniciar();
          }}
        >
          {(producto?.escalas ?? []).map((e) => (
            <option key={e.id} value={e.id}>
              Rinde {e.unidadesRinde} {producto?.unidadBase}
            </option>
          ))}
        </CampoSeleccion>
        <CampoTexto
          etiqueta="Tandas"
          inputMode="numeric"
          value={tandas}
          error={tandas && !tandasValidas ? "Ingresá un número entero." : undefined}
          onChange={(evento) => {
            setTandas(evento.target.value);
            reiniciar();
          }}
        />
      </div>
      <div>
        <Boton
          variante="secundario"
          disabled={!producto || !escalaId || !tandasValidas}
          cargando={calcular.isPending}
          onClick={() =>
            calcular.mutate(
              { productoId, escalaId, cantidadEscalas: cantidad },
              { onSuccess: setCalculo, onError: (e) => setErrores(comoErrorDeApi(e).mensajes) },
            )
          }
        >
          Ver qué se descuenta
        </Boton>
      </div>
      <Alerta tono="error" mensajes={errores} />

      {calculo && producto && (
        <div className="flex flex-col gap-3 rounded-2xl border border-border p-4">
          <p>
            Se van a sumar{" "}
            <strong>
              {calculo.unidadesAAgregar} {producto.unidadBase}
            </strong>{" "}
            a la vidriera y se descuentan estos insumos de los lotes que vencen primero:
          </p>
          <ul className="flex flex-col gap-2 text-sm">
            {calculo.insumos.map((i) => (
              <li key={i.insumoId} className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{i.nombre}:</span>
                {formatearCantidad(i.necesario, i.unidad)} de {formatearCantidad(i.disponible, i.unidad)}{" "}
                disponibles
                {!i.alcanza && <Insignia tono="peligro">No alcanza</Insignia>}
                {i.tieneVencidos && <Insignia tono="aviso">Tiene lotes vencidos para dar de baja</Insignia>}
              </li>
            ))}
          </ul>
          <div>
            <Boton disabled={!calculo.sePuedeRegistrar} onClick={() => setConfirmando(true)}>
              Confirmar producción
            </Boton>
          </div>
        </div>
      )}

      <Dialogo
        abierto={confirmando}
        titulo="¿Registrar la producción?"
        alCerrar={() => setConfirmando(false)}
        bloqueado={registrar.isPending}
      >
        <p>
          Se suman {calculo?.unidadesAAgregar} {producto?.unidadBase} de {producto?.nombre} y se descuentan
          los insumos.
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={() => setConfirmando(false)} disabled={registrar.isPending}>
            Cancelar
          </Boton>
          <Boton
            cargando={registrar.isPending}
            onClick={() =>
              registrar.mutate(
                { productoId, escalaId, cantidadEscalas: cantidad },
                {
                  onSuccess: (resultado) => {
                    setConfirmando(false);
                    setCalculo(null);
                    setHecho([
                      `La producción se registró. ${describirStock(resultado, producto?.unidadBase ?? "")}`,
                    ]);
                    setAvisos(resultado.avisos);
                  },
                  onError: (e) => {
                    setConfirmando(false);
                    setErrores(comoErrorDeApi(e).mensajes);
                  },
                },
              )
            }
          >
            Registrar producción
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}

function RegistrarMerma() {
  const existencias = useExistenciasVidriera("", "");
  const registrar = useRegistrarMerma();
  const [productoId, setProductoId] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [motivo, setMotivo] = useState("");
  const [errores, setErrores] = useState<Record<string, string | undefined>>({});
  const [generales, setGenerales] = useState<string[]>([]);
  const [hecho, setHecho] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);

  if (existencias.isPending) return <Cargando texto="Cargando la vidriera…" />;
  if (existencias.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(existencias.error).mensajes}
        alReintentar={() => void existencias.refetch()}
      />
    );
  }
  // Las cajas y los packs no tienen stock propio: la merma se registra sobre lo que los compone.
  const productos = existencias.data.filter((p) => !p.esCompuesto && p.stock > 0);
  const elegido = productos.find((p) => p.id === productoId);

  return (
    <form
      noValidate
      className="flex max-w-xl flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        setHecho(null);
        setGenerales([]);
        const nuevos: Record<string, string | undefined> = {};
        if (!productoId) nuevos.productoId = "Elegí el producto.";
        if (!/^\d+$/.test(cantidad.trim()) || Number(cantidad) <= 0)
          nuevos.cantidad = "Ingresá un número entero.";
        if (!motivo.trim()) nuevos.motivo = "Contá el motivo de la merma.";
        setErrores(nuevos);
        if (Object.keys(nuevos).length > 0) return;
        // Es una baja que no se deshace: se confirma antes.
        setConfirmando(true);
      }}
    >
      <p className="text-ink-soft">
        Para lo que se perdió sin venderse: se echó a perder, se rompió o se cayó. Se descuenta de la
        vidriera.
      </p>
      {hecho && <Alerta tono="exito" mensajes={[hecho]} />}
      <Alerta tono="error" mensajes={generales} />
      {productos.length === 0 ? (
        <EstadoVacio
          titulo="No hay productos con stock en la vidriera"
          texto="No hay nada para dar de baja."
        />
      ) : (
        <>
          <CampoSeleccion
            etiqueta="Producto"
            required
            value={productoId}
            error={errores.productoId}
            onChange={(evento) => setProductoId(evento.target.value)}
          >
            <option value="">Elegí un producto</option>
            {productos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre} (hay {p.stock} {p.unidadBase})
              </option>
            ))}
          </CampoSeleccion>
          <CampoTexto
            etiqueta={`Cantidad perdida${elegido ? ` (en ${elegido.unidadBase})` : ""}`}
            inputMode="numeric"
            required
            value={cantidad}
            error={errores.cantidad}
            onChange={(evento) => setCantidad(evento.target.value)}
          />
          <CampoTexto
            etiqueta="Motivo"
            required
            maxLength={200}
            placeholder="Por ejemplo: se cayó la bandeja"
            value={motivo}
            error={errores.motivo}
            onChange={(evento) => setMotivo(evento.target.value)}
          />
          <div>
            <Boton type="submit" cargando={registrar.isPending}>
              Registrar merma
            </Boton>
          </div>
        </>
      )}
      <Dialogo
        abierto={confirmando}
        titulo="¿Registrar la merma?"
        alCerrar={() => setConfirmando(false)}
        bloqueado={registrar.isPending}
      >
        <p>
          Se descuentan {cantidad} {elegido?.unidadBase} de {elegido?.nombre} de la vidriera. No se puede
          deshacer.
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={() => setConfirmando(false)} disabled={registrar.isPending}>
            Cancelar
          </Boton>
          <Boton
            variante="peligro"
            cargando={registrar.isPending}
            onClick={() => {
              registrar.mutate(
                { productoId, cantidad: Number(cantidad), motivo: motivo.trim() },
                {
                  onSuccess: (resultado) => {
                    setConfirmando(false);
                    setHecho(`La merma se registró. ${describirStock(resultado, elegido?.unidadBase ?? "")}`);
                    setCantidad("");
                    setMotivo("");
                  },
                  onError: (e) => {
                    setConfirmando(false);
                    const errorDeApi = comoErrorDeApi(e);
                    setErrores({
                      productoId: errorDeApi.errores.productoId?.[0],
                      cantidad: errorDeApi.errores.cantidad?.[0],
                      motivo: errorDeApi.errores.motivo?.[0],
                    });
                    setGenerales(
                      Object.keys(errorDeApi.errores).length > 0
                        ? errorDeApi.erroresGenerales
                        : errorDeApi.mensajes,
                    );
                  },
                },
              );
            }}
          >
            Confirmar merma
          </Boton>
        </div>
      </Dialogo>
    </form>
  );
}
