"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BLOQUE, entrada } from "@/components/panel/Bloque";
import { useResumenVencimientos } from "@/hooks/useInsumos";
import { useResumenDelInicio } from "@/hooks/usePedidos";
import { cn } from "@/lib/utils";

type Tono = "normal" | "aviso" | "peligro";

const COLOR_DEL_NUMERO: Record<Tono, string> = {
  normal: "text-ink",
  aviso: "text-amber-text",
  peligro: "text-error",
};

interface Numero {
  valor: ReactNode;
  etiqueta: string;
  tono?: Tono;
}

/** Una tarjeta del inicio: el nombre de la sección y sus números. Toda la tarjeta lleva a la sección. */
function Tarjeta({
  titulo,
  descripcion,
  href,
  numeros,
  estado,
}: {
  titulo: string;
  /** Qué hay en la sección. Se muestra si los números no se pudieron traer: es un acceso, no una alarma. */
  descripcion: string;
  href: string;
  numeros: Numero[];
  /** Mientras se consulta o si la consulta falló, en lugar de los números. */
  estado: "cargando" | "error" | "listo";
}) {
  return (
    <Link
      href={href}
      aria-busy={estado === "cargando"}
      className={cn(BLOQUE, "flex h-full flex-col gap-3 p-5 hover:border-primary")}
    >
      <span className="font-serif text-xl">{titulo}</span>
      {estado === "cargando" ? (
        <span role="status" className="text-sm text-ink-soft">
          Cargando…
        </span>
      ) : estado === "error" ? (
        <span className="text-sm text-ink-soft">{descripcion}</span>
      ) : (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {numeros.map((numero, indice) => (
            // Si la cantidad de números es impar, el último ocupa todo el ancho y no queda un hueco.
            <div
              key={numero.etiqueta}
              className={`flex flex-col-reverse justify-end ${
                numeros.length % 2 === 1 && indice === numeros.length - 1 ? "col-span-2" : ""
              }`}
            >
              <dt className="text-sm text-ink-soft">{numero.etiqueta}</dt>
              <dd className={`font-serif text-2xl ${COLOR_DEL_NUMERO[numero.tono ?? "normal"]}`}>
                {numero.valor}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Link>
  );
}

const estadoDe = (consulta: { isPending: boolean; isError: boolean }) =>
  consulta.isPending ? "cargando" : consulta.isError ? "error" : "listo";

/**
 * Los números del inicio del panel: pedidos, producción y lotes de insumos. Los calcula el
 * servidor; la pantalla solo los muestra y resalta los que piden atención.
 */
export function ResumenDelInicio() {
  const resumen = useResumenDelInicio();
  const lotes = useResumenVencimientos();
  const pedidos = resumen.data?.pedidos;
  const produccion = resumen.data?.produccion;
  const semana = produccion?.semana;

  return (
    // `contents`: cada tarjeta es una pieza más de la grilla del inicio.
    <ul className="contents" aria-label="Resumen">
      <li className="aparece xl:col-span-2" style={entrada(1)}>
        <Tarjeta
          titulo="Pedidos"
          descripcion="La agenda de los pedidos en curso y la búsqueda de cualquier pedido."
          href="/panel/pedidos"
          estado={estadoDe(resumen)}
          numeros={
            pedidos
              ? [
                  { valor: pedidos.enCurso, etiqueta: "en curso" },
                  {
                    valor: pedidos.listosParaEntregar,
                    etiqueta: "listos para entregar",
                    tono: pedidos.listosParaEntregar > 0 ? "aviso" : "normal",
                  },
                  { valor: pedidos.seRetiranEstaSemana, etiqueta: "se retiran esta semana" },
                ]
              : []
          }
        />
      </li>
      <li className="aparece xl:col-span-2" style={entrada(2)}>
        <Tarjeta
          titulo="Producción"
          descripcion="Las órdenes de producción y la carga de cada semana."
          href="/panel/produccion"
          estado={estadoDe(resumen)}
          numeros={
            produccion && semana
              ? [
                  { valor: produccion.porEmpezar, etiqueta: "por empezar" },
                  { valor: produccion.enProduccion, etiqueta: "en producción" },
                  {
                    valor: produccion.enRiesgo,
                    etiqueta: "en riesgo",
                    tono: produccion.enRiesgo > 0 ? "peligro" : "normal",
                  },
                  {
                    valor: `${semana.pedidos} de ${semana.capacidadMaxima}`,
                    etiqueta: "carga de la semana",
                    tono: semana.alerta ? "aviso" : "normal",
                  },
                ]
              : []
          }
        />
      </li>
      <li className="aparece sm:col-span-2 xl:col-span-2" style={entrada(3)}>
        <Tarjeta
          titulo="Lotes de insumos"
          descripcion="Los lotes que vencen pronto y los vencidos para dar de baja."
          href="/panel/lotes-por-vencer"
          estado={estadoDe(lotes)}
          numeros={
            lotes.data
              ? [
                  {
                    valor: lotes.data.porVencer,
                    etiqueta: `vencen en los próximos ${lotes.data.diasAlerta} días`,
                    tono: lotes.data.porVencer > 0 ? "aviso" : "normal",
                  },
                  {
                    valor: lotes.data.vencidos,
                    etiqueta: "vencidos para dar de baja",
                    tono: lotes.data.vencidos > 0 ? "peligro" : "normal",
                  },
                ]
              : []
          }
        />
      </li>
    </ul>
  );
}
