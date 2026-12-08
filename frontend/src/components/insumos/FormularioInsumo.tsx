"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoAreaDeTexto, CampoCasilla, CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { ConfirmarAccion, ResumenDeCambios, ResumenDeDatos } from "@/components/ui/ConfirmarAccion";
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
  proveedorIds: string[];
  stockMinimo: string;
  stockMaximo: string;
}

const CAMPOS = [
  "nombre",
  "descripcion",
  "unidadMedidaId",
  "esPerecedero",
  "proveedorIds",
  "stockMinimo",
  "stockMaximo",
] as const;

interface Props {
  /** Sin ficha es un alta (con umbrales opcionales); con ficha, la edición de ese insumo. */
  ficha?: InsumoFicha;
  alGuardar: (ficha: InsumoFicha) => void;
  alCancelar: () => void;
}

/** Alta o edición de un insumo. Las reglas (nombre único, umbrales, proveedores activos) las valida el servidor. */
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
      proveedorIds: ficha?.proveedores.map((p) => p.id) ?? [],
      stockMinimo: "",
      stockMaximo: "",
    },
  });
  const registrar = useRegistrarInsumo();
  const modificar = useModificarInsumo(ficha?.id ?? "");
  const guardando = registrar.isPending || modificar.isPending;
  const [porGuardar, setPorGuardar] = useState<{ valores: Valores; datos: DatosInsumo } | null>(null);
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

  // Los proveedores que ya tiene siguen en la lista aunque se hayan dado de baja, para no perderlos al editar.
  const opcionesProveedor = [...proveedores.data];
  for (const propio of ficha?.proveedores ?? []) {
    if (!opcionesProveedor.some((p) => p.id === propio.id)) {
      opcionesProveedor.push({ ...propio, contacto: null, email: "", telefono: "" });
    }
  }

  function guardar(datos: DatosInsumo) {
    const opciones = {
      onSuccess: (guardado: InsumoFicha) => {
        setPorGuardar(null);
        alGuardar(guardado);
      },
      onError: (error: unknown) => {
        setPorGuardar(null);
        setGenerales(aplicarErroresDelServidor(error, formulario.setError, CAMPOS));
      },
    };
    if (ficha) modificar.mutate(datos, opciones);
    else registrar.mutate(datos, opciones);
  }

  const unidadDe = (id: string) => {
    const unidad = unidades.data.find((u) => u.id === id);
    return unidad ? `${unidad.nombre} (${unidad.sigla})` : "";
  };
  const proveedoresDe = (ids: string[]) =>
    ids.length === 0
      ? "Sin proveedores"
      : opcionesProveedor
          .filter((p) => ids.includes(p.id))
          .map((p) => p.nombre)
          .join(", ");
  const siONo = (valor: boolean) => (valor ? "Sí" : "No");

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
          proveedorIds: valores.proveedorIds,
        };
        if (!ficha) {
          datos.stockMinimo = leerCantidad(valores.stockMinimo);
          datos.stockMaximo = leerCantidad(valores.stockMaximo);
        }
        setPorGuardar({ valores, datos });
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
      </div>
      <fieldset
        className="flex flex-col gap-2 rounded-2xl border border-border p-4"
        aria-describedby="ayuda-proveedores"
      >
        <legend className="px-1 text-sm font-semibold">Proveedores (opcional)</legend>
        <p id="ayuda-proveedores" className="text-sm text-ink-soft">
          Cuando falta stock se le pide cotización a todos y se compara el precio.
        </p>
        {opcionesProveedor.length === 0 ? (
          <p className="text-sm text-ink-soft">Todavía no hay proveedores registrados.</p>
        ) : (
          <div className="grid gap-1 sm:grid-cols-2">
            {opcionesProveedor.map((proveedor) => (
              <CampoCasilla
                key={proveedor.id}
                etiqueta={`${proveedor.nombre}${proveedor.activo ? "" : " (dado de baja)"}`}
                value={proveedor.id}
                {...register("proveedorIds")}
              />
            ))}
          </div>
        )}
        {errors.proveedorIds?.message && (
          <p role="alert" className="text-sm font-medium text-error">
            {errors.proveedorIds.message}
          </p>
        )}
      </fieldset>
      <CampoCasilla
        etiqueta="Es perecedero: cada lote que ingresa necesita fecha de vencimiento."
        error={errors.esPerecedero?.message}
        {...register("esPerecedero")}
      />

      {!ficha && (
        <fieldset className="flex flex-col gap-3 rounded-2xl border border-border p-4">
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
      <ConfirmarAccion
        abierto={porGuardar !== null}
        titulo={ficha ? `¿Guardar los cambios de ${ficha.nombre}?` : "¿Guardar el insumo?"}
        textoConfirmar={ficha ? "Sí, guardar cambios" : "Sí, guardar insumo"}
        cargando={guardando}
        alConfirmar={() => porGuardar && guardar(porGuardar.datos)}
        alCancelar={() => setPorGuardar(null)}
      >
        {porGuardar &&
          (ficha ? (
            <ResumenDeCambios
              filas={[
                ["Nombre", ficha.nombre, porGuardar.valores.nombre.trim()],
                ["Descripción", ficha.descripcion ?? "", porGuardar.valores.descripcion.trim()],
                ["Unidad", unidadDe(ficha.unidad.id), unidadDe(porGuardar.valores.unidadMedidaId)],
                [
                  "Proveedores",
                  proveedoresDe(ficha.proveedores.map((p) => p.id)),
                  proveedoresDe(porGuardar.valores.proveedorIds),
                ],
                ["Perecedero", siONo(ficha.esPerecedero), siONo(porGuardar.valores.esPerecedero)],
              ]}
            />
          ) : (
            <ResumenDeDatos
              filas={[
                ["Nombre", porGuardar.valores.nombre.trim()],
                ["Descripción", porGuardar.valores.descripcion.trim()],
                ["Unidad", unidadDe(porGuardar.valores.unidadMedidaId)],
                ["Proveedores", proveedoresDe(porGuardar.valores.proveedorIds)],
                ["Perecedero", siONo(porGuardar.valores.esPerecedero)],
                ["Stock mínimo", porGuardar.valores.stockMinimo.trim()],
                ["Stock máximo", porGuardar.valores.stockMaximo.trim()],
              ]}
            />
          ))}
      </ConfirmarAccion>
    </form>
  );
}
