"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { CampoFechaHora } from "@/components/ui/CampoFechaHora";
import { ConfirmarAccion, ResumenDeDatos } from "@/components/ui/ConfirmarAccion";
import { useRegistrarEntradaLote } from "@/hooks/useInsumos";
import { useProveedoresActivos } from "@/hooks/useProveedores";
import { formatearFecha, formatearPrecio } from "@/lib/formatos";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type { InsumoFicha, InventarioActualizado } from "@/types/inventario";
import { leerCantidad, validarCantidad } from "./cantidades";

interface Valores {
  cantidad: string;
  precioUnitario: string;
  proveedorId: string;
  fechaVencimiento: string;
}

const CAMPOS = ["cantidad", "precioUnitario", "proveedorId", "fechaVencimiento"] as const;

const obligatorio = (texto: string) =>
  texto.trim() === "" ? "Este dato es obligatorio." : validarCantidad(texto);

/** Registrar Entrada de Lote: cantidad, precio de compra, proveedor y vencimiento. */
export function FormularioEntradaLote({
  ficha,
  alGuardar,
  alCancelar,
}: {
  ficha: InsumoFicha;
  alGuardar: (resultado: InventarioActualizado) => void;
  alCancelar: () => void;
}) {
  const proveedores = useProveedoresActivos();
  const registrar = useRegistrarEntradaLote(ficha.id);
  const [generales, setGenerales] = useState<string[]>([]);
  const formulario = useForm<Valores>({
    defaultValues: {
      cantidad: "",
      precioUnitario: "",
      // Si el insumo tiene un solo proveedor activo, ese; si tiene varios, se elige.
      proveedorId:
        ficha.proveedores.filter((p) => p.activo).length === 1
          ? ficha.proveedores.find((p) => p.activo)!.id
          : "",
      fechaVencimiento: "",
    },
  });
  const {
    register,
    control,
    formState: { errors },
  } = formulario;
  const sigla = ficha.unidad.sigla;
  const [porGuardar, setPorGuardar] = useState<Valores | null>(null);

  function guardar(valores: Valores) {
    registrar.mutate(
      {
        cantidad: leerCantidad(valores.cantidad)!,
        precioUnitario: leerCantidad(valores.precioUnitario)!,
        proveedorId: valores.proveedorId || undefined,
        fechaVencimiento: valores.fechaVencimiento || undefined,
      },
      {
        onSuccess: (resultado) => {
          setPorGuardar(null);
          alGuardar(resultado);
        },
        onError: (error) => {
          setPorGuardar(null);
          setGenerales(aplicarErroresDelServidor(error, formulario.setError, CAMPOS));
        },
      },
    );
  }

  return (
    <form
      noValidate
      className="flex max-w-xl flex-col gap-4"
      onSubmit={formulario.handleSubmit((valores) => {
        setGenerales([]);
        setPorGuardar(valores);
      })}
    >
      <h2 className="font-serif text-2xl">Registrar entrada de lote</h2>
      <p className="text-ink-soft">
        Stock actual: {ficha.stockActual.toLocaleString("es-AR")} {sigla}.{" "}
        {ficha.esPerecedero ? "Es perecedero: la fecha de vencimiento es obligatoria." : ""}
      </p>
      <Alerta tono="error" mensajes={generales} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          etiqueta={`Cantidad recibida (${sigla})`}
          inputMode="decimal"
          autoComplete="off"
          required
          error={errors.cantidad?.message}
          {...register("cantidad", { validate: obligatorio })}
        />
        <CampoTexto
          etiqueta={`Precio de compra por ${sigla} ($)`}
          inputMode="decimal"
          autoComplete="off"
          required
          error={errors.precioUnitario?.message}
          {...register("precioUnitario", { validate: obligatorio })}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoSeleccion
          etiqueta="Proveedor (opcional)"
          disabled={proveedores.isPending}
          error={errors.proveedorId?.message}
          {...register("proveedorId")}
        >
          <option value="">Sin proveedor</option>
          {(proveedores.data ?? []).map((proveedor) => (
            <option key={proveedor.id} value={proveedor.id}>
              {proveedor.nombre}
            </option>
          ))}
        </CampoSeleccion>
        <Controller
          control={control}
          name="fechaVencimiento"
          rules={{ required: ficha.esPerecedero ? "Ingresá la fecha de vencimiento." : false }}
          render={({ field }) => (
            <CampoFechaHora
              etiqueta={ficha.esPerecedero ? "Fecha de vencimiento" : "Fecha de vencimiento (opcional)"}
              required={ficha.esPerecedero}
              error={errors.fechaVencimiento?.message}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" cargando={registrar.isPending}>
          Guardar entrada de lote
        </Boton>
        <Boton variante="secundario" onClick={alCancelar} disabled={registrar.isPending}>
          Cancelar
        </Boton>
      </div>
      <ConfirmarAccion
        abierto={porGuardar !== null}
        titulo={`¿Registrar la entrada de ${ficha.nombre}?`}
        textoConfirmar="Sí, registrar entrada"
        cargando={registrar.isPending}
        alConfirmar={() => porGuardar && guardar(porGuardar)}
        alCancelar={() => setPorGuardar(null)}
      >
        {porGuardar && (
          <>
            <ResumenDeDatos
              filas={[
                ["Cantidad", `${porGuardar.cantidad.trim()} ${sigla}`],
                [`Precio por ${sigla}`, formatearPrecio(leerCantidad(porGuardar.precioUnitario)!)],
                [
                  "Proveedor",
                  proveedores.data?.find((p) => p.id === porGuardar.proveedorId)?.nombre ?? "Sin proveedor",
                ],
                ["Vencimiento", formatearFecha(porGuardar.fechaVencimiento || null, "Sin vencimiento")],
              ]}
            />
            <p className="text-sm text-ink-soft">
              El precio de compra pasa a ser el precio vigente del insumo y se recalculan los costos de los
              productos que lo usan.
            </p>
          </>
        )}
      </ConfirmarAccion>
    </form>
  );
}
