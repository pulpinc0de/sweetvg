"use client";

import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoTexto } from "@/components/ui/Campo";
import { ConfirmarAccion } from "@/components/ui/ConfirmarAccion";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import {
  type OpcionTorta,
  type TipoOpcionTorta,
  useCrearOpcionTorta,
  useModificarOpcionTorta,
  useOpcionesTorta,
} from "@/hooks/useOpcionesTorta";
import { useResumenDeRecetasTorta } from "@/hooks/useRecetasTorta";
import { comoErrorDeApi } from "@/lib/errores";
import { RecetaPorKilo } from "./RecetaPorKilo";

/**
 * Los sabores del bizcochuelo y los rellenos que se ofrecen en la torta personalizada. No cambian
 * el precio: la torta se cobra por kilo según la cubierta.
 */
export function SaboresYRellenos() {
  const consulta = useOpcionesTorta();
  const recetas = useResumenDeRecetasTorta();
  const insumosPorOpcion = new Map((recetas.data ?? []).map((o) => [o.id, o.cantidadDeInsumos]));

  return (
    <section aria-labelledby="titulo-sabores" className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 id="titulo-sabores" className="font-serif text-2xl">
          Sabores y rellenos de la torta
        </h2>
        <p className="text-ink-soft">
          Lo que se ofrece al pedir una torta personalizada, en la tienda y en el local. No cambian el precio.
          Una opción desactivada deja de ofrecerse, pero los pedidos que ya la tienen la conservan. Cada una
          lleva su receta por kilo (qué insumos lleva 1 kg de torta): <strong>sin receta no se ofrece</strong>,
          porque el sistema no sabría qué insumos reservar.
        </p>
      </header>
      {consulta.isPending ? (
        <Cargando texto="Cargando los sabores y rellenos…" />
      ) : consulta.isError ? (
        <EstadoError
          mensajes={comoErrorDeApi(consulta.error).mensajes}
          alReintentar={() => void consulta.refetch()}
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <Lista
            tipo="Sabor"
            titulo="Sabores del bizcochuelo"
            opciones={consulta.data}
            insumosPorOpcion={insumosPorOpcion}
          />
          <Lista tipo="Relleno" titulo="Rellenos" opciones={consulta.data} insumosPorOpcion={insumosPorOpcion} />
        </div>
      )}
    </section>
  );
}

function Lista({
  tipo,
  titulo,
  opciones,
  insumosPorOpcion,
}: {
  tipo: TipoOpcionTorta;
  titulo: string;
  opciones: OpcionTorta[];
  /** Cuántos insumos lleva la receta por kilo de cada opción (si ya se cargó el resumen). */
  insumosPorOpcion: Map<string, number>;
}) {
  const delTipo = opciones.filter((o) => o.tipo === tipo);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border p-5">
      <h3 className="font-serif text-xl">{titulo}</h3>
      {delTipo.length === 0 ? (
        <p className="text-sm text-ink-soft">Todavía no hay opciones: agregá la primera.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {delTipo.map((opcion) => (
            <FilaDeOpcion key={opcion.id} opcion={opcion} cantidadDeInsumos={insumosPorOpcion.get(opcion.id)} />
          ))}
        </ul>
      )}
      <AgregarOpcion tipo={tipo} />
    </div>
  );
}

function FilaDeOpcion({ opcion, cantidadDeInsumos }: { opcion: OpcionTorta; cantidadDeInsumos?: number }) {
  const modificar = useModificarOpcionTorta();
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState(opcion.nombre);
  /** El cambio que espera confirmación: renombrar o activar/desactivar. */
  const [porConfirmar, setPorConfirmar] = useState<"renombrar" | "estado" | null>(null);
  const error = modificar.isError ? comoErrorDeApi(modificar.error) : null;
  const tipoEnTexto = opcion.tipo === "Sabor" ? "el sabor" : "el relleno";

  function confirmar() {
    const cerrar = () => setPorConfirmar(null);
    if (porConfirmar === "renombrar") {
      modificar.mutate(
        { id: opcion.id, nombre },
        {
          onSuccess: () => {
            cerrar();
            setEditando(false);
          },
          onError: cerrar,
        },
      );
    } else {
      modificar.mutate({ id: opcion.id, activo: !opcion.activo }, { onSettled: cerrar });
    }
  }

  const confirmacion = (
    <ConfirmarAccion
      abierto={porConfirmar !== null}
      titulo={
        porConfirmar === "renombrar"
          ? `¿Renombrar ${tipoEnTexto} «${opcion.nombre}»?`
          : `¿${opcion.activo ? "Desactivar" : "Reactivar"} ${tipoEnTexto} «${opcion.nombre}»?`
      }
      textoConfirmar={
        porConfirmar === "renombrar" ? "Sí, renombrar" : opcion.activo ? "Sí, desactivar" : "Sí, reactivar"
      }
      cargando={modificar.isPending}
      alConfirmar={confirmar}
      alCancelar={() => setPorConfirmar(null)}
    >
      <p>
        {porConfirmar === "renombrar"
          ? `Va a pasar a llamarse «${nombre.trim()}». Los pedidos ya hechos conservan el nombre anterior.`
          : opcion.activo
            ? "Deja de ofrecerse al pedir una torta. Los pedidos que ya lo tienen lo conservan."
            : "Vuelve a ofrecerse al pedir una torta."}
      </p>
    </ConfirmarAccion>
  );

  if (editando) {
    return (
      <li className="py-3">
        <form
          noValidate
          className="flex flex-wrap items-end gap-2"
          onSubmit={(evento) => {
            evento.preventDefault();
            modificar.reset();
            setPorConfirmar("renombrar");
          }}
        >
          <div className="min-w-48 flex-1">
            <CampoTexto
              etiqueta={`Nuevo nombre de ${opcion.nombre}`}
              value={nombre}
              maxLength={60}
              error={error?.errores.nombre?.[0]}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <Boton type="submit" cargando={modificar.isPending}>
            Guardar
          </Boton>
          <Boton
            variante="texto"
            onClick={() => {
              setNombre(opcion.nombre);
              modificar.reset();
              setEditando(false);
            }}
          >
            Cancelar
          </Boton>
        </form>
        {error && !error.errores.nombre && <Alerta tono="error" mensajes={error.mensajes} className="mt-2" />}
        {confirmacion}
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <span className="flex items-center gap-2">
        <span className={opcion.activo ? undefined : "text-ink-soft line-through"}>{opcion.nombre}</span>
        {!opcion.activo && <Insignia tono="apagado">Desactivada</Insignia>}
        {cantidadDeInsumos === 0 && <Insignia tono="aviso">Sin receta</Insignia>}
      </span>
      <span className="flex flex-wrap gap-1">
        <RecetaPorKilo opcionId={opcion.id} nombre={opcion.nombre} cantidadDeInsumos={cantidadDeInsumos} />
        <Boton variante="texto" aria-label={`Renombrar ${opcion.nombre}`} onClick={() => setEditando(true)}>
          Renombrar
        </Boton>
        <Boton
          variante="texto"
          cargando={modificar.isPending}
          aria-label={`${opcion.activo ? "Desactivar" : "Reactivar"} ${opcion.nombre}`}
          onClick={() => {
            modificar.reset();
            setPorConfirmar("estado");
          }}
        >
          {opcion.activo ? "Desactivar" : "Reactivar"}
        </Boton>
      </span>
      {error && <Alerta tono="error" mensajes={error.mensajes} className="w-full" />}
      {confirmacion}
    </li>
  );
}

function AgregarOpcion({ tipo }: { tipo: TipoOpcionTorta }) {
  const crear = useCrearOpcionTorta();
  const [nombre, setNombre] = useState("");
  const [agregada, setAgregada] = useState<string | null>(null);
  const error = crear.isError ? comoErrorDeApi(crear.error) : null;
  const etiqueta = tipo === "Sabor" ? "Nuevo sabor" : "Nuevo relleno";
  const [confirmando, setConfirmando] = useState(false);

  function agregar() {
    crear.mutate(
      { tipo, nombre },
      {
        onSuccess: (opcion) => {
          setConfirmando(false);
          setAgregada(opcion.nombre);
          setNombre("");
        },
        onError: () => setConfirmando(false),
      },
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-2"
      onSubmit={(evento) => {
        evento.preventDefault();
        setAgregada(null);
        crear.reset();
        setConfirmando(true);
      }}
    >
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1">
          <CampoTexto
            etiqueta={etiqueta}
            value={nombre}
            maxLength={60}
            error={error?.errores.nombre?.[0]}
            onChange={(e) => setNombre(e.target.value)}
          />
        </div>
        <Boton type="submit" variante="secundario" cargando={crear.isPending} disabled={nombre.trim() === ""}>
          Agregar
        </Boton>
      </div>
      {error && !error.errores.nombre && <Alerta tono="error" mensajes={error.mensajes} />}
      {agregada && <Alerta tono="exito">Se agregó {agregada}.</Alerta>}
      <ConfirmarAccion
        abierto={confirmando}
        titulo={`¿Agregar ${tipo === "Sabor" ? "el sabor" : "el relleno"} «${nombre.trim()}»?`}
        textoConfirmar="Sí, agregar"
        cargando={crear.isPending}
        alConfirmar={agregar}
        alCancelar={() => setConfirmando(false)}
      >
        <p>Se va a ofrecer al pedir una torta personalizada, en la tienda y en el local.</p>
      </ConfirmarAccion>
    </form>
  );
}
