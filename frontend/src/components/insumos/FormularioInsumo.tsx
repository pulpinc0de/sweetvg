"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoAreaDeTexto, CampoCasilla, CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useModificarInsumo, useRegistrarInsumo, useUnidadesDeMedida } from "@/hooks/useInsumos";
import { useProveedoresActivos } from "@/hooks/useProveedores";
import { comoErrorDeApi } from "@/lib/errores";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type { DatosInsumo, InsumoFicha } from "@/types/inventario";
import { leerCantidad, validarCantidad } from "./cantidades";

interface Valores {
  nombre: string;
  descripcion: string;
  unidadMedidaId: string;
  esPerecedero: boolean;
  proveedorPrincipalId: string;
  stockMinimo: string;
  stockMaximo: string;
}

const CAMPOS = [
  "nombre",
  "descripcion",
  "unidadMedidaId",
  "esPerecedero",
  "proveedorPrincipalId",
  "stockMinimo",
  "stockMaximo",
] as const;

interface Props {
  /** Sin ficha es un alta (con umbrales opcionales); con ficha, la edición de ese insumo. */
  ficha?: InsumoFicha;
  alGuardar: (ficha: InsumoFicha) => void;
  alCancelar: () => void;
}

/** Alta o edición de un insumo. Las reglas (nombre único, umbrales, proveedor activo) las valida el servidor. */
export function FormularioInsumo({ ficha, alGuardar, alCancelar }: Props) {
  const unidades = useUnidadesDeMedida();
  const proveedores = useProveedoresActivos();
  const [generales, setGenerales] = useState<string[]>([]);
  const formulario = useForm<Valores>({
    defaultValues: {
      nombre: ficha?.nombre ?? "",
      descripcion: ficha?.descripcion ?? "",
      unidadMedidaId: ficha?.unidad.id ?? "",
      esPerecedero: ficha?.esPerecedero ?? false,
      proveedorPrincipalId: ficha?.proveedorPrincipal?.id ?? "",
      stockMinimo: "",
      stockMaximo: "",
    },
  });
  const registrar = useRegistrarInsumo();
  const modificar = useModificarInsumo(ficha?.id ?? "");
  const guardando = registrar.isPending || modificar.isPending;
  const {
    register,
    formState: { errors },
  } = formulario;

  if (unidades.isPending || proveedores.isPending) return <Cargando texto="Preparando el formulario…" />;
  if (unidades.isError || proveedores.isError) {
    const error = comoErrorDeApi(unidades.error ?? proveedores.error);
    return (
      <EstadoError
        mensajes={error.mensajes}
        alReintentar={() => {
          void unidades.refetch();
          void proveedores.refetch();
        }}
      />
    );
  }

  // El proveedor actual sigue en la lista aunque se haya dado de baja, para no perderlo al editar.
  const opcionesProveedor = [...proveedores.data];
  if (ficha?.proveedorPrincipal && !opcionesProveedor.some((p) => p.id === ficha.proveedorPrincipal?.id)) {
    opcionesProveedor.unshift({
      ...ficha.proveedorPrincipal,
      contacto: null,
      email: "",
      telefono: "",
      activo: false,
    });
  }

  return (
    <form
      noValidate
      className="flex max-w-xl flex-col gap-4"
      onSubmit={formulario.handleSubmit((valores) => {
        setGenerales([]);
        const datos: DatosInsumo = {
          nombre: valores.nombre,
          descripcion: valores.descripcion,
          unidadMedidaId: valores.unidadMedidaId,
          esPerecedero: valores.esPerecedero,
          proveedorPrincipalId: valores.proveedorPrincipalId || null,
        };
        if (!ficha) {
          datos.stockMinimo = leerCantidad(valores.stockMinimo);
          datos.stockMaximo = leerCantidad(valores.stockMaximo);
        }
        const opciones = {
          onSuccess: alGuardar,
          onError: (error: unknown) =>
            setGenerales(aplicarErroresDelServidor(error, formulario.setError, CAMPOS)),
        };
        if (ficha) modificar.mutate(datos, opciones);
        else registrar.mutate(datos, opciones);
      })}
    >
      <Alerta tono="error" mensajes={generales} />
      <CampoTexto
        etiqueta="Nombre"
        autoComplete="off"
        required
        error={errors.nombre?.message}
        {...register("nombre", { required: "Ingresá el nombre del insumo." })}
      />
      <CampoAreaDeTexto
        etiqueta="Descripción (opcional)"
        maxLength={500}
        error={errors.descripcion?.message}
        {...register("descripcion")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoSeleccion
          etiqueta="Unidad de medida"
          required
          disabled={Boolean(ficha?.restricciones.cambiarUnidad)}
          ayuda={ficha?.restricciones.cambiarUnidad ?? "En esta unidad se cargan los lotes y el stock."}
          error={errors.unidadMedidaId?.message}
          {...register("unidadMedidaId", {
            required: "Elegí la unidad de medida.",
          })}
        >
          <option value="">Elegí una unidad</option>
          {unidades.data.map((unidad) => (
            <option key={unidad.id} value={unidad.id}>
              {unidad.nombre} ({unidad.sigla})
            </option>
          ))}
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta="Proveedor principal (opcional)"
          ayuda="A este proveedor se le pide cotización cuando falta stock."
          error={errors.proveedorPrincipalId?.message}
          {...register("proveedorPrincipalId")}
        >
          <option value="">Sin proveedor principal</option>
          {opcionesProveedor.map((proveedor) => (
            <option key={proveedor.id} value={proveedor.id}>
              {proveedor.nombre}
              {proveedor.activo ? "" : " (dado de baja)"}
            </option>
          ))}
        </CampoSeleccion>
      </div>
      <CampoCasilla
        etiqueta="Es perecedero: cada lote que ingresa necesita fecha de vencimiento."
        error={errors.esPerecedero?.message}
        {...register("esPerecedero")}
      />

      {!ficha && (
        <fieldset className="flex flex-col gap-3 rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-semibold">Alertas de stock (opcional)</legend>
          <p className="text-sm text-ink-soft">
            Debajo del mínimo se pide cotización al proveedor; el máximo indica hasta cuánto reponer. Podés
            configurarlas después desde la ficha.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoTexto
              etiqueta="Stock mínimo"
              inputMode="decimal"
              autoComplete="off"
              error={errors.stockMinimo?.message}
              {...register("stockMinimo", { validate: validarCantidad })}
            />
            <CampoTexto
              etiqueta="Stock máximo"
              inputMode="decimal"
              autoComplete="off"
              error={errors.stockMaximo?.message}
              {...register("stockMaximo", { validate: validarCantidad })}
            />
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap gap-3">
        <Boton type="submit" cargando={guardando}>
          {ficha ? "Guardar cambios" : "Guardar insumo"}
        </Boton>
        <Boton variante="secundario" onClick={alCancelar} disabled={guardando}>
          Cancelar
        </Boton>
      </div>
    </form>
  );
}
