"use client";

import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { type RecetaTorta, useGuardarRecetaTorta, useRecetaTorta } from "@/hooks/useRecetasTorta";
import { comoErrorDeApi } from "@/lib/errores";

interface Linea {
  /** Para identificar la fila mientras se edita. */
  clave: number;
  insumoId: string;
  cantidad: string;
  unidadMedidaId: string;
}

/** Un número escrito con coma o punto; si no es un número, viaja vacío y el servidor avisa qué corregir. */
function aNumero(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  return limpio === "" || Number.isNaN(Number(limpio)) ? null : Number(limpio);
}

/**
 * El botón "Receta por kilo" de un sabor o relleno y el diálogo para editarla: cuánto de cada
 * insumo lleva un kilo de torta. Con eso el sistema sabe qué insumos necesita cada pedido.
 */
export function RecetaPorKilo({
  opcionId,
  nombre,
  cantidadDeInsumos,
}: {
  opcionId: string;
  nombre: string;
  cantidadDeInsumos: number | undefined;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Boton variante="texto" aria-label={`Receta por kilo de ${nombre}`} onClick={() => setAbierto(true)}>
        {cantidadDeInsumos ? `Receta (${cantidadDeInsumos} insumos)` : "Cargar receta"}
      </Boton>
      <Dialogo abierto={abierto} titulo={`Receta por kilo: ${nombre}`} alCerrar={() => setAbierto(false)}>
        {abierto && <Editor opcionId={opcionId} alCerrar={() => setAbierto(false)} />}
      </Dialogo>
    </>
  );
}

function Editor({ opcionId, alCerrar }: { opcionId: string; alCerrar: () => void }) {
  const consulta = useRecetaTorta(opcionId, true);
  if (consulta.isPending) return <Cargando texto="Cargando la receta…" />;
  if (consulta.isError) {
    return (
      <EstadoError mensajes={comoErrorDeApi(consulta.error).mensajes} alReintentar={() => void consulta.refetch()} />
    );
  }
  return <Formulario receta={consulta.data} alCerrar={alCerrar} />;
}

function Formulario({ receta, alCerrar }: { receta: RecetaTorta; alCerrar: () => void }) {
  const guardar = useGuardarRecetaTorta(receta.opcion.id);
  const [siguiente, setSiguiente] = useState(receta.insumos.length);
  const [lineas, setLineas] = useState<Linea[]>(() =>
    receta.insumos.map((i, clave) => ({
      clave,
      insumoId: i.insumoId,
      cantidad: String(i.cantidad).replace(".", ","),
      unidadMedidaId: i.unidadMedidaId,
    })),
  );
  const error = guardar.isError ? comoErrorDeApi(guardar.error) : null;
  const errorDe = (indice: number, campo: string) => error?.errores[`insumos.${indice}.${campo}`]?.[0];
  const disponibles = new Map(receta.insumosDisponibles.map((i) => [i.id, i]));
  const tipo = receta.opcion.tipo === "Sabor" ? "este sabor" : "este relleno";

  function cambiar(clave: number, cambios: Partial<Linea>) {
    guardar.reset();
    setLineas((actuales) => actuales.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)));
  }

  function agregar() {
    guardar.reset();
    setLineas((actuales) => [...actuales, { clave: siguiente, insumoId: "", cantidad: "", unidadMedidaId: "" }]);
    setSiguiente(siguiente + 1);
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        guardar.mutate(
          {
            insumos: lineas.map((l) => ({
              insumoId: l.insumoId,
              cantidad: aNumero(l.cantidad),
              unidadMedidaId: l.unidadMedidaId,
            })),
          },
          { onSuccess: alCerrar },
        );
      }}
    >
      <p className="text-sm text-ink-soft">
        Cuánto de cada insumo lleva <strong>1 kg</strong> de torta con {tipo}. Con esto el sistema calcula qué
        insumos necesita cada pedido. Sin insumos, la receta se borra.
      </p>
      {lineas.length === 0 ? (
        <p className="text-sm text-ink-soft">Todavía no tiene insumos.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {lineas.map((linea, indice) => {
            const elegido = disponibles.get(linea.insumoId);
            return (
              <li key={linea.clave} className="grid items-end gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
                <CampoSeleccion
                  etiqueta={`Insumo ${indice + 1}`}
                  value={linea.insumoId}
                  error={errorDe(indice, "insumoId")}
                  onChange={(e) => {
                    const insumo = disponibles.get(e.target.value);
                    cambiar(linea.clave, { insumoId: e.target.value, unidadMedidaId: insumo?.unidad.id ?? "" });
                  }}
                >
                  <option value="">Elegí un insumo</option>
                  {receta.insumosDisponibles.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre}
                    </option>
                  ))}
                </CampoSeleccion>
                <CampoTexto
                  etiqueta={`Cantidad del insumo ${indice + 1}`}
                  inputMode="decimal"
                  value={linea.cantidad}
                  error={errorDe(indice, "cantidad")}
                  onChange={(e) => cambiar(linea.clave, { cantidad: e.target.value })}
                />
                <CampoSeleccion
                  etiqueta={`Unidad del insumo ${indice + 1}`}
                  value={linea.unidadMedidaId}
                  error={errorDe(indice, "unidadMedidaId")}
                  onChange={(e) => cambiar(linea.clave, { unidadMedidaId: e.target.value })}
                >
                  <option value="">—</option>
                  {(elegido?.unidadesPermitidas ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.sigla}
                    </option>
                  ))}
                </CampoSeleccion>
                <Boton
                  variante="secundario"
                  aria-label={`Quitar el insumo ${indice + 1}`}
                  onClick={() => {
                    guardar.reset();
                    setLineas((actuales) => actuales.filter((l) => l.clave !== linea.clave));
                  }}
                >
                  Quitar
                </Boton>
              </li>
            );
          })}
        </ul>
      )}
      <div>
        <Boton variante="secundario" onClick={agregar}>
          Agregar insumo
        </Boton>
      </div>
      {error && Object.keys(error.errores).length === 0 && <Alerta tono="error" mensajes={error.mensajes} />}
      {error && Object.keys(error.errores).length > 0 && (
        <Alerta tono="error">Revisá los insumos marcados.</Alerta>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <Boton variante="secundario" disabled={guardar.isPending} onClick={alCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" cargando={guardar.isPending}>
          Guardar receta
        </Boton>
      </div>
    </form>
  );
}
