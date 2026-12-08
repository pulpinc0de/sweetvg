"use client";

import { Alerta } from "@/components/ui/Alerta";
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
  /** Se está abriendo el cobro o ya se va camino a MercadoPago. */
  yendoAPagar: boolean;
  tipo: TipoPedido;
  opciones: OpcionesDeSolicitud;
  cubierta: string;
  pisos: BorradorDePiso[];
  /** Lo que calculó el servidor: los productos de la mesa dulce, las porciones, el total y la seña. */
  estimacion?: Estimacion;
  /** El servidor todavía está calculando el precio de lo último que se eligió. */
  calculando: boolean;
  fecha: string;
  hora: string;
  alConfirmar: () => void;
  alCerrar: () => void;
}

/** La etiqueta de una opción de la lista, o el texto que escribió el cliente si eligió "Otra". */
function etiqueta(lista: { valor: string; etiqueta: string }[], valor: string, personalizado: string): string {
  if (valor === "Otro" || valor === "Otra") return personalizado.trim() || valor;
  return lista.find((opcion) => opcion.valor === valor)?.etiqueta ?? valor;
}

/**
 * "¿Confirmar compra?": el resumen de lo que se compra, lo que se paga ahora y al retirar, el plazo
 * para cancelar y el aviso de que la seña no se devuelve. Al confirmar se va a pagar la seña.
 * No calcula nada: muestra lo elegido y lo que calculó el servidor.
 */
export function ConfirmarCompra({
  abierto,
  yendoAPagar,
  tipo,
  opciones,
  cubierta,
  pisos,
  estimacion,
  calculando,
  fecha,
  hora,
  alConfirmar,
  alCerrar,
}: Props) {
  const conTorta = tipo !== "MesaDulce";
  const conMesa = tipo !== "Torta";
  // Sin el precio del servidor no hay nada que confirmar.
  const total = calculando ? null : (estimacion?.totalEstimado ?? null);
  const sena = calculando ? null : (estimacion?.senaEstimada ?? null);
  const saldo = estimacion?.saldoEstimado ?? null;
  const conPrecio = total !== null && sena !== null;

  return (
    <Dialogo abierto={abierto} titulo="¿Confirmar compra?" alCerrar={alCerrar} bloqueado={yendoAPagar}>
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

      {total !== null && sena !== null ? (
        <dl aria-label="Pago" className="flex flex-col gap-1 border-t border-border pt-3">
          <div className="flex justify-between gap-4 text-lg font-semibold">
            <dt>Total</dt>
            <dd>{formatearPrecio(total)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Seña ({opciones.reglas.porcentajeSena}%) que pagás ahora</dt>
            <dd className="font-semibold">{formatearPrecio(sena)}</dd>
          </div>
          {saldo !== null && (
            <div className="flex justify-between gap-4">
              <dt className="text-ink-soft">Resto, al retirar</dt>
              <dd className="font-semibold">{formatearPrecio(saldo)}</dd>
            </div>
          )}
        </dl>
      ) : (
        <p role="status" className="text-sm text-ink-soft">
          {calculando ? "Calculando el precio…" : "Todavía no tenemos el precio: revisá que esté todo completo."}
        </p>
      )}

      <p className="text-sm">{opciones.textos.plazoCancelacion[tipo]}</p>
      <Alerta tono="info">{opciones.textos.avisoNoReintegro}</Alerta>

      <div className="flex flex-wrap justify-end gap-3">
        <Boton variante="secundario" onClick={alCerrar} disabled={yendoAPagar}>
          Volver
        </Boton>
        <Boton cargando={yendoAPagar} disabled={!conPrecio} onClick={alConfirmar}>
          {yendoAPagar ? "Yendo a MercadoPago…" : "Confirmar y pagar la seña"}
        </Boton>
      </div>
    </Dialogo>
  );
}
