"use client";

import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import {
  type OpcionTorta,
  type TipoOpcionTorta,
  useCrearOpcionTorta,
  useModificarOpcionTorta,
  useOpcionesTorta,
} from "@/hooks/useOpcionesTorta";
import { comoErrorDeApi } from "@/lib/errores";

/**
 * Los sabores del bizcochuelo y los rellenos que se ofrecen en la torta personalizada. No cambian
 * el precio: la torta se cobra por kilo según la cubierta.
 */
export function SaboresYRellenos() {
  const consulta = useOpcionesTorta();

  return (
    <section aria-labelledby="titulo-sabores" className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 id="titulo-sabores" className="font-serif text-2xl">
          Sabores y rellenos de la torta
        </h2>
        <p className="text-ink-soft">
          Lo que se ofrece al pedir una torta personalizada, en la tienda y en el local. No cambian el precio.
          Una opción desactivada deja de ofrecerse, pero los pedidos que ya la tienen la conservan. Además de
          estas, siempre se puede elegir &quot;Otro&quot; y escribirlo.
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
          <Lista tipo="Sabor" titulo="Sabores del bizcochuelo" opciones={consulta.data} />
          <Lista tipo="Relleno" titulo="Rellenos" opciones={consulta.data} />
        </div>
      )}
    </section>
  );
}

function Lista({
  tipo,
  titulo,
  opciones,
}: {
  tipo: TipoOpcionTorta;
  titulo: string;
  opciones: OpcionTorta[];
}) {
  const delTipo = opciones.filter((o) => o.tipo === tipo);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line p-5">
      <h3 className="font-serif text-xl">{titulo}</h3>
      {delTipo.length === 0 ? (
        <p className="text-sm text-ink-soft">Todavía no hay opciones: agregá la primera.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {delTipo.map((opcion) => (
            <FilaDeOpcion key={opcion.id} opcion={opcion} />
          ))}
        </ul>
      )}
      <AgregarOpcion tipo={tipo} />
    </div>
  );
}

function FilaDeOpcion({ opcion }: { opcion: OpcionTorta }) {
  const modificar = useModificarOpcionTorta();
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState(opcion.nombre);
  const error = modificar.isError ? comoErrorDeApi(modificar.error) : null;

  if (editando) {
    return (
      <li className="py-3">
        <form
          noValidate
          className="flex flex-wrap items-end gap-2"
          onSubmit={(evento) => {
            evento.preventDefault();
            modificar.mutate({ id: opcion.id, nombre }, { onSuccess: () => setEditando(false) });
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
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <span className="flex items-center gap-2">
        <span className={opcion.activo ? undefined : "text-ink-soft line-through"}>{opcion.nombre}</span>
        {!opcion.activo && <Insignia tono="apagado">Desactivada</Insignia>}
      </span>
      <span className="flex gap-1">
        <Boton variante="texto" aria-label={`Renombrar ${opcion.nombre}`} onClick={() => setEditando(true)}>
          Renombrar
        </Boton>
        <Boton
          variante="texto"
          cargando={modificar.isPending}
          aria-label={`${opcion.activo ? "Desactivar" : "Reactivar"} ${opcion.nombre}`}
          onClick={() => modificar.mutate({ id: opcion.id, activo: !opcion.activo })}
        >
          {opcion.activo ? "Desactivar" : "Reactivar"}
        </Boton>
      </span>
      {error && <Alerta tono="error" mensajes={error.mensajes} className="w-full" />}
    </li>
  );
}

function AgregarOpcion({ tipo }: { tipo: TipoOpcionTorta }) {
  const crear = useCrearOpcionTorta();
  const [nombre, setNombre] = useState("");
  const [agregada, setAgregada] = useState<string | null>(null);
  const error = crear.isError ? comoErrorDeApi(crear.error) : null;
  const etiqueta = tipo === "Sabor" ? "Nuevo sabor" : "Nuevo relleno";

  return (
    <form
      noValidate
      className="flex flex-col gap-2"
      onSubmit={(evento) => {
        evento.preventDefault();
        setAgregada(null);
        crear.mutate(
          { tipo, nombre },
          {
            onSuccess: (opcion) => {
              setAgregada(opcion.nombre);
              setNombre("");
            },
          },
        );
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
    </form>
  );
}
