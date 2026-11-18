"use client";

import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoAreaDeTexto, CampoTexto } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { useCrearCategoria, useModificarCategoria } from "@/hooks/useCategorias";
import { comoErrorDeApi } from "@/lib/errores";
import type { CategoriaProducto } from "@/types/productos";

interface Props {
  abierto: boolean;
  /** Si viene, se modifica esa categoría; si no, se crea una nueva. */
  categoria?: CategoriaProducto | null;
  alCerrar: () => void;
  alGuardar?: (categoria: CategoriaProducto) => void;
}

type Paso = "datos" | "confirmar";

/**
 * Crear o modificar una categoría del catálogo, en dos pasos: primero los datos y después la
 * confirmación con el resumen de lo que se va a guardar. El servidor valida todo.
 */
export function DialogoCategoria({ abierto, categoria = null, alCerrar, alGuardar }: Props) {
  const crear = useCrearCategoria();
  const modificar = useModificarCategoria(categoria?.id ?? "");
  const mutacion = categoria ? modificar : crear;
  const [paso, setPaso] = useState<Paso>("datos");
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [errores, setErrores] = useState<Record<string, string[]>>({});
  const [generales, setGenerales] = useState<string[]>([]);

  // Cada vez que se abre arranca de cero (o con los datos de la categoría a modificar).
  const [abiertoAntes, setAbiertoAntes] = useState(abierto);
  if (abierto !== abiertoAntes) {
    setAbiertoAntes(abierto);
    if (abierto) {
      setPaso("datos");
      setNombre(categoria?.nombre ?? "");
      setDescripcion(categoria?.descripcion ?? "");
      setErrores({});
      setGenerales([]);
    }
  }

  const datos = { nombre: nombre.trim(), descripcion: descripcion.trim() };
  const sinCambios =
    categoria !== null &&
    datos.nombre === categoria.nombre &&
    datos.descripcion === (categoria.descripcion ?? "");

  function revisar() {
    setGenerales([]);
    // Solo lo mínimo para avisar rápido; el resto lo valida el servidor.
    if (datos.nombre === "") {
      setErrores({ nombre: ["Escribí el nombre de la categoría."] });
      return;
    }
    if (sinCambios) {
      setErrores({});
      setGenerales(["No hay cambios para guardar."]);
      return;
    }
    setErrores({});
    setPaso("confirmar");
  }

  function guardar() {
    mutacion.mutate(datos, {
      onSuccess: (guardada) => {
        alGuardar?.(guardada);
        alCerrar();
      },
      onError: (error) => {
        const errorDeApi = comoErrorDeApi(error);
        setErrores(errorDeApi.errores);
        setGenerales(
          Object.keys(errorDeApi.errores).length > 0 ? errorDeApi.erroresGenerales : errorDeApi.mensajes,
        );
        setPaso("datos");
      },
    });
  }

  const titulo =
    paso === "confirmar"
      ? categoria
        ? "¿Guardar los cambios?"
        : "¿Crear la categoría?"
      : categoria
        ? "Modificar categoría"
        : "Nueva categoría";

  return (
    <Dialogo abierto={abierto} titulo={titulo} alCerrar={alCerrar} bloqueado={mutacion.isPending}>
      {paso === "datos" ? (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(evento) => {
            evento.preventDefault();
            revisar();
          }}
        >
          <Alerta tono={sinCambios ? "info" : "error"} mensajes={generales} />
          <CampoTexto
            etiqueta="Nombre"
            required
            autoComplete="off"
            maxLength={100}
            value={nombre}
            error={errores.nombre?.[0]}
            onChange={(evento) => setNombre(evento.target.value)}
          />
          <CampoAreaDeTexto
            etiqueta="Descripción (opcional)"
            maxLength={300}
            value={descripcion}
            error={errores.descripcion?.[0]}
            ayuda="Qué productos agrupa. Es solo para el panel."
            onChange={(evento) => setDescripcion(evento.target.value)}
          />
          <div className="flex flex-wrap justify-end gap-3">
            <Boton variante="secundario" onClick={alCerrar}>
              Cancelar
            </Boton>
            <Boton type="submit">{categoria ? "Guardar cambios" : "Crear categoría"}</Boton>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          {categoria ? (
            <>
              <p>Vas a guardar estos cambios en la categoría «{categoria.nombre}»:</p>
              <Resumen
                filas={[
                  ["Nombre", categoria.nombre, datos.nombre],
                  ["Descripción", categoria.descripcion ?? "", datos.descripcion],
                ]}
              />
              {categoria.cantidadProductos > 0 && datos.nombre !== categoria.nombre && (
                <p className="text-sm text-ink-soft">
                  Los {categoria.cantidadProductos} productos de esta categoría van a aparecer con el nombre
                  nuevo.
                </p>
              )}
            </>
          ) : (
            <>
              <p>Vas a crear esta categoría del catálogo:</p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-paper p-4 text-sm">
                <dt className="font-semibold">Nombre</dt>
                <dd>{datos.nombre}</dd>
                <dt className="font-semibold">Descripción</dt>
                <dd>{datos.descripcion || "Sin descripción"}</dd>
              </dl>
            </>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <Boton variante="secundario" disabled={mutacion.isPending} onClick={() => setPaso("datos")}>
              Volver
            </Boton>
            <Boton cargando={mutacion.isPending} onClick={guardar}>
              {categoria ? "Sí, guardar cambios" : "Sí, crear categoría"}
            </Boton>
          </div>
        </div>
      )}
    </Dialogo>
  );
}

/** Lo que cambia: solo se muestran los datos que son distintos. */
function Resumen({ filas }: { filas: [string, string, string][] }) {
  const cambiadas = filas.filter(([, antes, despues]) => antes !== despues);
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-paper p-4 text-sm">
      {cambiadas.map(([etiqueta, antes, despues]) => (
        <div key={etiqueta} className="contents">
          <dt className="font-semibold">{etiqueta}</dt>
          <dd>
            <span className="text-ink-soft line-through">{antes || "Sin descripción"}</span>
            {" → "}
            <span>{despues || "Sin descripción"}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
