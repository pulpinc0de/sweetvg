"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { useRegistrarMovimiento } from "@/hooks/useInsumos";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import { formatearFecha } from "@/lib/formatos";
import type { InsumoFicha, InventarioActualizado, TipoDeSalida } from "@/types/inventario";
import { formatearCantidad, leerCantidad, validarCantidad } from "./cantidades";

interface Valores {
  tipoMovimiento: TipoDeSalida;
  cantidad: string;
  motivo: string;
  loteId: string;
}

const CAMPOS = ["tipoMovimiento", "cantidad", "motivo", "loteId"] as const;

const TIPOS: { valor: TipoDeSalida; etiqueta: string }[] = [
  { valor: "EgresoConsumo", etiqueta: "Egreso por consumo" },
  { valor: "AjusteDesperdicio", etiqueta: "Ajuste por desperdicio" },
  { valor: "BajaVencimiento", etiqueta: "Baja por vencimiento" },
];

/**
 * Registrar Movimiento de Inventario: consumo y desperdicio descuentan de los lotes que vencen
 * primero (lo hace el servidor); la baja por vencimiento da de baja el saldo de un lote vencido.
 */
export function FormularioMovimiento({
  ficha,
  loteInicial,
  alGuardar,
  alCancelar,
}: {
  ficha: InsumoFicha;
  /** Un lote vencido elegido de antemano (desde Lotes Próximos a Vencer). */
  loteInicial?: string;
  alGuardar: (resultado: InventarioActualizado) => void;
  alCancelar: () => void;
}) {
  const registrar = useRegistrarMovimiento(ficha.id);
  const [generales, setGenerales] = useState<string[]>([]);
  const formulario = useForm<Valores>({
    defaultValues: {
      tipoMovimiento: loteInicial ? "BajaVencimiento" : "EgresoConsumo",
      cantidad: "",
      motivo: loteInicial ? "Lote vencido" : "",
      loteId: loteInicial ?? "",
    },
  });
  const {
    register,
    formState: { errors },
  } = formulario;
  const tipo = useWatch({ control: formulario.control, name: "tipoMovimiento" });
  const esBaja = tipo === "BajaVencimiento";
  const sigla = ficha.unidad.sigla;
  const vencidos = ficha.lotes.filter((l) => l.situacion === "Vencido");

  return (
    <form
      noValidate
      className="flex max-w-xl flex-col gap-4"
      onSubmit={formulario.handleSubmit((valores) => {
        setGenerales([]);
        registrar.mutate(
          {
            tipoMovimiento: valores.tipoMovimiento,
            cantidad: esBaja ? undefined : leerCantidad(valores.cantidad),
            motivo: valores.motivo.trim() || undefined,
            loteId: esBaja ? valores.loteId : undefined,
          },
          {
            onSuccess: alGuardar,
            onError: (error) => setGenerales(aplicarErroresDelServidor(error, formulario.setError, CAMPOS)),
          },
        );
      })}
    >
      <h2 className="font-serif text-2xl">Registrar movimiento de inventario</h2>
      <p className="text-ink-soft">
        Stock actual: {formatearCantidad(ficha.stockActual, sigla)}. Las salidas se descuentan de los lotes
        que vencen primero; los lotes vencidos no se usan.
      </p>
      <Alerta tono="error" mensajes={generales} />
      <CampoSeleccion
        etiqueta="Tipo de movimiento"
        required
        error={errors.tipoMovimiento?.message}
        {...register("tipoMovimiento")}
      >
        {TIPOS.map((t) => (
          <option key={t.valor} value={t.valor}>
            {t.etiqueta}
          </option>
        ))}
      </CampoSeleccion>

      {esBaja ? (
        vencidos.length === 0 ? (
          <Alerta tono="info" mensajes={["Este insumo no tiene lotes vencidos con saldo."]} />
        ) : (
          <CampoSeleccion
            etiqueta="Lote vencido a dar de baja"
            required
            ayuda="Se da de baja todo lo que le queda al lote."
            error={errors.loteId?.message}
            {...register("loteId", { required: esBaja ? "Elegí el lote vencido." : false })}
          >
            <option value="">Elegí un lote</option>
            {vencidos.map((lote) => (
              <option key={lote.id} value={lote.id}>
                Venció el {formatearFecha(lote.fechaVencimiento)} · quedan{" "}
                {formatearCantidad(lote.cantidadRestante, sigla)}
              </option>
            ))}
          </CampoSeleccion>
        )
      ) : (
        <CampoTexto
          etiqueta={`Cantidad (${sigla})`}
          inputMode="decimal"
          autoComplete="off"
          required
          error={errors.cantidad?.message}
          {...register("cantidad", {
            validate: (texto) =>
              esBaja ? true : texto.trim() === "" ? "Ingresá la cantidad." : validarCantidad(texto),
          })}
        />
      )}

      <CampoTexto
        etiqueta={tipo === "EgresoConsumo" ? "Motivo (opcional)" : "Motivo"}
        autoComplete="off"
        maxLength={200}
        required={tipo !== "EgresoConsumo"}
        error={errors.motivo?.message}
        {...register("motivo", {
          validate: (texto) => (tipo !== "EgresoConsumo" && texto.trim() === "" ? "Contá el motivo." : true),
        })}
      />

      <div className="flex flex-wrap gap-3">
        <Boton type="submit" cargando={registrar.isPending} disabled={esBaja && vencidos.length === 0}>
          Confirmar movimiento
        </Boton>
        <Boton variante="secundario" onClick={alCancelar} disabled={registrar.isPending}>
          Cancelar
        </Boton>
      </div>
    </form>
  );
}
