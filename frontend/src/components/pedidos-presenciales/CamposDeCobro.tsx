"use client";

import { CampoTexto } from "@/components/ui/Campo";
import type { MedioPresencial } from "@/types/pedidos-presenciales";

export interface BorradorDeCobro {
  medioPago: MedioPresencial | "";
  /** Como texto, tal como se escribe. */
  montoRecibido: string;
  comprobante: string;
}

export const COBRO_VACIO: BorradorDeCobro = { medioPago: "", montoRecibido: "", comprobante: "" };

const MEDIOS: { valor: MedioPresencial; etiqueta: string }[] = [
  { valor: "Efectivo", etiqueta: "Efectivo" },
  { valor: "Transferencia", etiqueta: "Transferencia" },
  { valor: "QR", etiqueta: "QR" },
];

/**
 * El texto de un monto como número para enviar. Acepta la forma de escribir de acá ("20.000",
 * "1.500,50") y también "1500.5". Vacío o inválido viaja sin valor: el servidor avisa qué corregir.
 */
export function aNumero(texto: string): number | undefined {
  let limpio = texto.replace(/[\s$]/g, "");
  if (limpio.includes(",")) limpio = limpio.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(limpio)) limpio = limpio.replace(/\./g, "");
  if (limpio === "" || Number.isNaN(Number(limpio))) return undefined;
  return Number(limpio);
}

/** Lo que se envía al servidor: el monto recibido solo en efectivo; el comprobante, si se cargó. */
export function aDatosDeCobro(borrador: BorradorDeCobro) {
  return {
    medioPago: borrador.medioPago as MedioPresencial,
    ...(borrador.medioPago === "Efectivo"
      ? { montoRecibido: aNumero(borrador.montoRecibido) }
      : borrador.comprobante.trim()
        ? { comprobante: borrador.comprobante.trim() }
        : {}),
  };
}

interface Props {
  valor: BorradorDeCobro;
  deshabilitado: boolean;
  /** Errores del servidor por campo (`medioPago`, `montoRecibido`, `comprobante`). */
  errores: Record<string, string | undefined>;
  alCambiar: (cambios: Partial<BorradorDeCobro>) => void;
}

/**
 * Cómo pagó el cliente en el mostrador. El dinero lo recibe el operador por fuera: el sistema lo
 * registra y, en efectivo, calcula el vuelto.
 */
export function CamposDeCobro({ valor, deshabilitado, errores, alCambiar }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Medio de pago</legend>
        <div className="flex flex-wrap gap-3">
          {MEDIOS.map((medio) => (
            <label
              key={medio.valor}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 ${
                valor.medioPago === medio.valor ? "border-terracotta bg-paper" : "border-line-strong bg-white"
              }`}
            >
              <input
                type="radio"
                name="medioPago"
                value={medio.valor}
                checked={valor.medioPago === medio.valor}
                disabled={deshabilitado}
                className="size-5 accent-terracotta"
                onChange={() => alCambiar({ medioPago: medio.valor })}
              />
              {medio.etiqueta}
            </label>
          ))}
        </div>
        {errores.medioPago && (
          <p role="alert" className="text-sm font-medium text-error">
            {errores.medioPago}
          </p>
        )}
      </fieldset>

      {valor.medioPago === "Efectivo" && (
        <CampoTexto
          etiqueta="Dinero recibido"
          inputMode="decimal"
          autoComplete="off"
          required
          ayuda="Lo que entregó el cliente. Al registrar el cobro se calcula el vuelto."
          value={valor.montoRecibido}
          disabled={deshabilitado}
          error={errores.montoRecibido}
          onChange={(e) => alCambiar({ montoRecibido: e.target.value })}
        />
      )}
      {(valor.medioPago === "Transferencia" || valor.medioPago === "QR") && (
        <CampoTexto
          etiqueta="Número de operación (opcional)"
          autoComplete="off"
          maxLength={100}
          ayuda="Revisá en el comprobante del cliente que el monto sea el correcto."
          value={valor.comprobante}
          disabled={deshabilitado}
          error={errores.comprobante}
          onChange={(e) => alCambiar({ comprobante: e.target.value })}
        />
      )}
    </div>
  );
}
