"use client";

import { useSearchParams } from "next/navigation";
import { type ReactNode, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useBuscarParaHistorico, useHistorico } from "@/hooks/useHistorico";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha, formatearMomento, formatearPrecio } from "@/lib/formatos";
import type {
  Elegido,
  HistoricoInsumo,
  HistoricoPresentacion,
  InsumoParaHistorico,
  ProductoParaHistorico,
  Variacion,
} from "@/types/historico";

type Tipo = "insumo" | "producto";

const SIN_PERIODO = { desde: "", hasta: "" };

/** Consultar Histórico de Precios: cómo cambiaron los precios de un insumo o de una presentación. */
export function HistoricoPrecios() {
  const parametros = useSearchParams();
  // Desde la ficha de un insumo o de un producto se llega con el elemento ya elegido.
  const inicial: Elegido | null = parametros.get("insumo")
    ? { tipo: "insumo", id: parametros.get("insumo")! }
    : parametros.get("presentacion")
      ? { tipo: "presentacion", id: parametros.get("presentacion")! }
      : null;
  const [tipo, setTipo] = useState<Tipo>(inicial?.tipo === "insumo" ? "insumo" : "producto");
  const [elegido, setElegido] = useState<Elegido | null>(inicial);
  const [borrador, setBorrador] = useState(SIN_PERIODO);
  const [periodo, setPeriodo] = useState(SIN_PERIODO);
  const consulta = useHistorico(elegido, periodo);
  const error = consulta.isError ? comoErrorDeApi(consulta.error) : null;
  const hayErrorDeCampo = Boolean(error && Object.keys(error.errores).length > 0);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Histórico de precios</h1>
        <p className="text-ink-soft">
          Cómo cambiaron en el tiempo el precio de los insumos y el costo y el precio de venta de los
          productos.
        </p>
      </header>

      <section className="flex flex-col gap-4 rounded-2xl border border-border p-5">
        <fieldset className="flex flex-wrap gap-4">
          <legend className="mb-2 text-sm font-semibold">¿Qué querés consultar?</legend>
          {(["producto", "insumo"] as const).map((opcion) => (
            <label key={opcion} className="flex items-center gap-2">
              <input
                type="radio"
                name="tipo"
                checked={tipo === opcion}
                className="size-4 accent-terracotta"
                onChange={() => setTipo(opcion)}
              />
              {opcion === "producto" ? "Un producto" : "Un insumo"}
            </label>
          ))}
        </fieldset>
        <Buscador key={tipo} tipo={tipo} alElegir={setElegido} />
        <form
          noValidate
          className="grid gap-4 sm:grid-cols-3"
          onSubmit={(evento) => {
            evento.preventDefault();
            setPeriodo(borrador);
          }}
        >
          <CampoTexto
            etiqueta="Desde"
            type="date"
            ayuda="Sin fechas: los últimos 12 meses."
            value={borrador.desde}
            error={error?.errores.desde?.[0]}
            onChange={(e) => setBorrador({ ...borrador, desde: e.target.value })}
          />
          <CampoTexto
            etiqueta="Hasta"
            type="date"
            value={borrador.hasta}
            error={error?.errores.hasta?.[0]}
            onChange={(e) => setBorrador({ ...borrador, hasta: e.target.value })}
          />
          <div className="flex items-end pb-6">
            <Boton type="submit" disabled={!elegido} cargando={consulta.isFetching}>
              Ver el período
            </Boton>
          </div>
        </form>
      </section>

      {!elegido ? (
        <EstadoVacio
          titulo="Elegí un producto o un insumo."
          texto="Buscalo por su nombre; en los productos, elegí además la presentación."
        />
      ) : consulta.isPending ? (
        <Cargando texto="Buscando los precios…" />
      ) : consulta.isError ? (
        hayErrorDeCampo ? null : (
          <EstadoError mensajes={error!.mensajes} alReintentar={() => void consulta.refetch()} />
        )
      ) : "insumo" in consulta.data ? (
        <ResultadoInsumo historico={consulta.data} />
      ) : (
        <ResultadoPresentacion historico={consulta.data} />
      )}
    </div>
  );
}

function Buscador({ tipo, alElegir }: { tipo: Tipo; alElegir: (elegido: Elegido) => void }) {
  const [texto, setTexto] = useState("");
  const [buscado, setBuscado] = useState("");
  const [producto, setProducto] = useState<ProductoParaHistorico | null>(null);
  const resultados = useBuscarParaHistorico(tipo, buscado);

  return (
    <div className="flex flex-col gap-3">
      <form
        noValidate
        className="flex flex-wrap items-end gap-3"
        onSubmit={(evento) => {
          evento.preventDefault();
          setProducto(null);
          setBuscado(texto.trim());
        }}
      >
        <div className="min-w-64 flex-1">
          <CampoTexto
            etiqueta={tipo === "insumo" ? "Nombre del insumo" : "Nombre del producto"}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </div>
        <Boton type="submit" variante="secundario" cargando={resultados.isFetching}>
          Buscar
        </Boton>
      </form>

      {resultados.isError && (
        <p role="alert" className="text-sm text-error">
          {comoErrorDeApi(resultados.error).mensajes[0]}
        </p>
      )}
      {resultados.data && resultados.data.length === 0 && (
        <p className="text-sm text-ink-soft">No se encontraron resultados.</p>
      )}
      {resultados.data && resultados.data.length > 0 && !producto && (
        <ul className="flex flex-wrap gap-2" aria-label="Resultados de la búsqueda">
          {resultados.data.map((item) => (
            <li key={item.id}>
              <Boton
                variante="secundario"
                onClick={() => {
                  if (tipo === "insumo") {
                    alElegir({ tipo: "insumo", id: item.id });
                  } else {
                    const elegido = item as ProductoParaHistorico;
                    setProducto(elegido);
                    if (elegido.presentaciones.length === 1) {
                      alElegir({ tipo: "presentacion", id: elegido.presentaciones[0].id });
                    }
                  }
                }}
              >
                {tipo === "insumo" ? `${item.nombre} (${(item as InsumoParaHistorico).unidad})` : item.nombre}
                {item.activo ? "" : " · inactivo"}
              </Boton>
            </li>
          ))}
        </ul>
      )}
      {producto && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64">
            <CampoSeleccion
              etiqueta={`Presentación de ${producto.nombre}`}
              defaultValue={producto.presentaciones.length === 1 ? producto.presentaciones[0].id : ""}
              onChange={(e) => e.target.value && alElegir({ tipo: "presentacion", id: e.target.value })}
            >
              <option value="">Elegí una presentación</option>
              {producto.presentaciones.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                  {p.activo ? "" : " (desactivada)"}
                </option>
              ))}
            </CampoSeleccion>
          </div>
          <Boton variante="texto" onClick={() => setProducto(null)}>
            Elegir otro producto
          </Boton>
        </div>
      )}
    </div>
  );
}

function TextoVariacion({ etiqueta, variacion }: { etiqueta: string; variacion: Variacion | null }) {
  if (!variacion) return null;
  const sube = variacion.diferencia > 0;
  return (
    <p>
      {etiqueta}: {formatearPrecio(variacion.inicial)} → {formatearPrecio(variacion.final)} (
      <strong>
        {sube ? "+" : ""}
        {formatearPrecio(variacion.diferencia)}
        {variacion.porcentaje === null
          ? ""
          : ` · ${sube ? "+" : ""}${variacion.porcentaje.toLocaleString("es-AR")} %`}
      </strong>
      )
    </p>
  );
}

function Encabezado({
  titulo,
  periodo,
  vigente,
  huboCambios,
  children,
}: {
  titulo: string;
  periodo: { desde: string; hasta: string };
  vigente: string | null;
  huboCambios: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-label="Resumen" className="flex flex-col gap-2 rounded-2xl border border-border bg-muted p-5">
      <h2 className="font-serif text-2xl">{titulo}</h2>
      <p className="text-sm text-ink-soft">
        Período: {formatearFecha(periodo.desde)} al {formatearFecha(periodo.hasta)}
      </p>
      {vigente && <p className="text-lg">Vigente hoy: {vigente}</p>}
      {huboCambios ? children : <p className="font-semibold text-amber-text">Sin cambios en el período.</p>}
    </section>
  );
}

/** Puntos para el gráfico en escalones: cada valor desde su fecha, en orden cronológico. */
function puntos<T extends { fechaDesde: string }>(
  registros: T[],
  valor: (r: T) => Record<string, number | null>,
) {
  return [...registros].reverse().map((r) => ({ fecha: formatearFecha(r.fechaDesde), ...valor(r) }));
}

function Grafico({
  datos,
  lineas,
}: {
  datos: Record<string, string | number | null>[];
  lineas: { clave: string; nombre: string; color: string }[];
}) {
  if (datos.length < 2) return null;
  return (
    <section aria-labelledby="titulo-evolucion" className="flex flex-col gap-3">
      <h2 id="titulo-evolucion" className="font-serif text-2xl">
        Evolución
      </h2>
      <div className="h-72 w-full rounded-2xl border border-border p-3">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={datos}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey="fecha" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} tickFormatter={(v: number) => formatearPrecio(v)} width={90} />
            <Tooltip formatter={(v) => formatearPrecio(Number(v))} />
            <Legend />
            {lineas.map((l) => (
              <Line
                key={l.clave}
                type="stepAfter"
                dataKey={l.clave}
                name={l.nombre}
                stroke={l.color}
                strokeWidth={2}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function ResultadoInsumo({ historico }: { historico: HistoricoInsumo }) {
  const { insumo } = historico;
  if (!historico.hayRegistros) {
    return <EstadoVacio titulo="Todavía no hay precios registrados." texto={`Para ${insumo.nombre}.`} />;
  }
  return (
    <div className="flex flex-col gap-8">
      <Encabezado
        titulo={`${insumo.nombre} (por ${insumo.unidad})`}
        periodo={historico.periodo}
        vigente={historico.vigente ? formatearPrecio(historico.vigente.precioUnitario) : null}
        huboCambios={historico.huboCambios}
      >
        <TextoVariacion etiqueta="Variación del precio" variacion={historico.variacion} />
      </Encabezado>
      <Grafico
        datos={puntos(historico.registros, (r) => ({ precio: r.precioUnitario }))}
        lineas={[{ clave: "precio", nombre: "Precio unitario", color: "var(--color-terracotta)" }]}
      />
      <Tabla
        encabezados={["Precio unitario", "Desde", "Hasta", "Origen", "Usuario"]}
        filas={historico.registros.map((r) => [
          formatearPrecio(r.precioUnitario),
          formatearMomento(r.fechaDesde),
          r.fechaHasta ? formatearMomento(r.fechaHasta) : "Vigente",
          r.origenEtiqueta,
          r.usuario,
        ])}
      />
    </div>
  );
}

function ResultadoPresentacion({ historico }: { historico: HistoricoPresentacion }) {
  const { presentacion } = historico;
  if (!historico.hayRegistros) {
    return (
      <EstadoVacio titulo="Todavía no hay precios registrados." texto={`Para ${presentacion.nombre}.`} />
    );
  }
  const vigente = historico.vigente;
  return (
    <div className="flex flex-col gap-8">
      <Encabezado
        titulo={presentacion.nombre}
        periodo={historico.periodo}
        vigente={
          vigente
            ? `${formatearPrecio(vigente.precioVenta)} (costo ${
                vigente.costoTotal === null ? "sin calcular" : formatearPrecio(vigente.costoTotal)
              })`
            : null
        }
        huboCambios={historico.huboCambios}
      >
        <TextoVariacion etiqueta="Variación del precio de venta" variacion={historico.variacionPrecio} />
        <TextoVariacion etiqueta="Variación del costo" variacion={historico.variacionCosto} />
      </Encabezado>
      <Grafico
        datos={puntos(historico.registros, (r) => ({ precio: r.precioVenta, costo: r.costoTotal }))}
        lineas={[
          { clave: "precio", nombre: "Precio de venta", color: "var(--color-terracotta)" },
          { clave: "costo", nombre: "Costo", color: "var(--color-ok)" },
        ]}
      />
      <Tabla
        encabezados={[
          "Costo",
          "Precio de venta",
          "Margen sobre costo",
          "Desde",
          "Hasta",
          "Motivo",
          "Usuario",
        ]}
        filas={historico.registros.map((r) => [
          r.costoTotal === null ? "—" : formatearPrecio(r.costoTotal),
          formatearPrecio(r.precioVenta),
          r.margen === null ? "—" : `${r.margen.toLocaleString("es-AR")} %`,
          formatearMomento(r.fechaDesde),
          r.fechaHasta ? formatearMomento(r.fechaHasta) : "Vigente",
          r.motivoEtiqueta,
          r.usuario,
        ])}
      />
    </div>
  );
}

function Tabla({ encabezados, filas }: { encabezados: string[]; filas: string[][] }) {
  return (
    <section aria-labelledby="titulo-cambios" className="flex flex-col gap-3">
      <h2 id="titulo-cambios" className="font-serif text-2xl">
        Cambios
      </h2>
      <p className="text-sm text-ink-soft">Del más reciente al más antiguo.</p>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted text-ink-soft">
            <tr>
              {encabezados.map((e) => (
                <th key={e} className="px-4 py-3 font-semibold">
                  {e}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filas.map((fila, i) => (
              <tr key={i}>
                {fila.map((celda, j) => (
                  <td key={j} className="px-4 py-3">
                    {celda}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
