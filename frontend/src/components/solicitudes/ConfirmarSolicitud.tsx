"use client";

import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { formatearFechaLarga, formatearPrecio } from "@/lib/formatos";
import type { Estimacion, OpcionesDeSolicitud, TipoPedido } from "@/types/solicitudes";
import type { BorradorDePiso } from "./PisoDeTorta";

const TIPOS: Record<TipoPedido, string> = {
  Torta: "Torta personalizada",
  TortaConMesaDulce: "Torta personalizada con mesa dulce",
  MesaDulce: "Mesa dulce",
};

interface Props {
  abierto: boolean;
  enviando: boolean;
  enviada: boolean;
  tipo: TipoPedido;
  opciones: OpcionesDeSolicitud;
  cubierta: string;
  pisos: BorradorDePiso[];
  /** Lo que estimó el servidor: los productos de la mesa dulce, las porciones y el precio. */
  estimacion?: Estimacion;
  fecha: string;
  hora: string;
  alConfirmar: () => void;
  alCerrar: () => void;
}

/** La etiqueta de una opción de la lista, o el texto que escribió el cliente si eligió "Otro/Otra". */
function etiqueta(lista: { valor: string; etiqueta: string }[], valor: string, personalizado: string): string {
  if (valor === "Otro" || valor === "Otra") return personalizado.trim() || valor;
  return lista.find((opcion) => opcion.valor === valor)?.etiqueta ?? valor;
}

/** Resumen de la solicitud antes de enviarla. No calcula nada: muestra lo elegido y lo que estimó el servidor. */
export function ConfirmarSolicitud({
  abierto,
  enviando,
  enviada,
  tipo,
  opciones,
  cubierta,
  pisos,
  estimacion,
  fecha,
  hora,
  alConfirmar,
  alCerrar,
}: Props) {
  const conTorta = tipo !== "MesaDulce";
  const conMesa = tipo !== "Torta";
  const ocupado = enviando || enviada;

  return (
    <Dialogo abierto={abierto} titulo="¿Confirmar pedido personalizado?" alCerrar={alCerrar} bloqueado={ocupado}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-ink-soft">Pedido</dt>
        <dd>{TIPOS[tipo]}</dd>
        {conTorta && (
          <>
            <dt className="text-ink-soft">Cubierta</dt>
            <dd>{etiqueta(opciones.cubiertas, cubierta, "")}</dd>
          </>
        )}
        <dt className="text-ink-soft">Retiro</dt>
        <dd>
          {formatearFechaLarga(fecha)}, a las {hora} hs, en el local
        </dd>
      </dl>

      {conTorta && (
        <section aria-label="Pisos" className="flex flex-col gap-1">
          <p className="font-semibold">Pisos</p>
          <ul className="flex flex-col gap-1 text-sm">
            {pisos.map((piso, indice) => (
              <li key={indice}>
                Piso {indice + 1}: {etiqueta(opciones.formas, piso.forma, piso.formaPersonalizada)}, {piso.pesoKg} kg,{" "}
                {etiqueta(opciones.sabores, piso.sabor, piso.saborPersonalizado)} con{" "}
                {etiqueta(opciones.rellenos, piso.relleno, piso.rellenoPersonalizado)}
              </li>
            ))}
          </ul>
          {estimacion && estimacion.porcionesTotales > 0 && (
            <p className="text-sm text-ink-soft">
              {estimacion.pesoTotalKg} kg en total, unas {estimacion.porcionesTotales} porciones.
            </p>
          )}
        </section>
      )}

      {conMesa && estimacion && estimacion.items.length > 0 && (
        <section aria-label="Mesa dulce" className="flex flex-col gap-1">
          <p className="font-semibold">Mesa dulce</p>
          <ul className="flex flex-col gap-1 text-sm">
            {estimacion.items.map((item) => (
              <li key={item.productoId}>
                {item.cantidad} × {item.nombre}
              </li>
            ))}
          </ul>
        </section>
      )}

      {estimacion?.totalEstimado != null && (
        <p className="flex justify-between border-t border-line pt-3 text-lg font-semibold">
          <span>Precio estimado</span>
          <span>{formatearPrecio(estimacion.totalEstimado)}</span>
        </p>
      )}

      <p className="text-sm">
        Esto es una <strong>solicitud</strong>, todavía no es un pedido. La revisamos y te respondemos con el precio
        final. Si la confirmamos, vas a poder pagar la seña para reservar la fecha.
      </p>

      <div className="flex flex-wrap justify-end gap-3">
        <Boton variante="secundario" onClick={alCerrar} disabled={ocupado}>
          Volver
        </Boton>
        <Boton cargando={ocupado} onClick={alConfirmar}>
          {enviada ? "Enviada" : "Confirmar y enviar"}
        </Boton>
      </div>
    </Dialogo>
  );
}
