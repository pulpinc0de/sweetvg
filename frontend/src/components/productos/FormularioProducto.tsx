"use client";

import { useEffect, useRef, useState } from "react";
import {
  type Control,
  type UseFormRegister,
  type UseFormSetValue,
  useFieldArray,
  useForm,
  useWatch,
} from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoAreaDeTexto, CampoCasilla, CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { ConfirmarAccion, ResumenDeDatos } from "@/components/ui/ConfirmarAccion";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import {
  useCalcularCostos,
  useModificarProducto,
  useOpcionesDeProducto,
  useRegistrarProducto,
} from "@/hooks/useProductos";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type {
  CostosCalculados,
  DefinicionProducto,
  OpcionesDeProducto,
  ProductoFicha,
  ProductoGuardado,
} from "@/types/productos";
import {
  aDefinicion,
  insumoVacio,
  sePuedeCalcular,
  valoresIniciales,
  type ValoresProducto,
} from "./definicion";
import { DialogoCategoria } from "./DialogoCategoria";
import { PanelDeCostos } from "./PanelDeCostos";

const ESPERA_CALCULO_MS = 600;

/** Errores del servidor que corresponden a una sección entera y no a un campo. */
const SECCIONES = ["presentaciones", "escalas", "componentes", "insumosAdicionales"] as const;

interface Props {
  /** Sin ficha es un alta; con ficha, la modificación de ese producto. */
  ficha?: ProductoFicha;
  alGuardar: (producto: ProductoGuardado) => void;
  alCancelar: () => void;
}

/** Registrar o Modificar Producto, con su receta o sus componentes y el cálculo de costos en vivo. */
export function FormularioProducto(props: Props) {
  const opciones = useOpcionesDeProducto();
  if (opciones.isPending) return <Cargando texto="Preparando el formulario…" />;
  if (opciones.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(opciones.error).mensajes}
        alReintentar={() => void opciones.refetch()}
      />
    );
  }
  return <Formulario {...props} opciones={opciones.data} />;
}

function Formulario({ ficha, alGuardar, alCancelar, opciones }: Props & { opciones: OpcionesDeProducto }) {
  const formulario = useForm<ValoresProducto>({
    defaultValues: valoresIniciales(ficha, opciones.escalaMaximaMesaDulcePorDefecto),
  });
  const { register, control, setValue, setError, handleSubmit, formState } = formulario;
  const errors = formState.errors;
  const presentaciones = useFieldArray({ control, name: "presentaciones" });
  const escalas = useFieldArray({ control, name: "escalas" });
  const componentes = useFieldArray({ control, name: "componentes" });
  const adicionales = useFieldArray({ control, name: "insumosAdicionales" });
  const valores = useWatch({ control }) as ValoresProducto;
  const esElaborado = valores.tipoProducto === "Elaborado";

  const registrar = useRegistrarProducto();
  const modificar = useModificarProducto(ficha?.id ?? "");
  const calcular = useCalcularCostos();
  const [costos, setCostos] = useState<CostosCalculados | null>(ficha?.costos ?? null);
  const [generales, setGenerales] = useState<string[]>([]);
  const [deSeccion, setDeSeccion] = useState<Record<string, string[]>>({});
  const guardando = registrar.isPending || modificar.isPending;
  const [creandoCategoria, setCreandoCategoria] = useState(false);
  const categoriaNueva = useRef<string | null>(null);

  // La categoría recién creada se elige sola apenas aparece en la lista de opciones.
  useEffect(() => {
    const id = categoriaNueva.current;
    if (!id || !opciones.categorias.some((c) => c.id === id)) return;
    categoriaNueva.current = null;
    setValue("categoriaId", id, { shouldDirty: true, shouldValidate: true });
  }, [opciones.categorias, setValue]);

  // Costos en vivo: se piden al servidor cuando se deja de escribir un instante.
  const calcularMutate = calcular.mutate;
  const firma = JSON.stringify(aDefinicion(valores, false));
  useEffect(() => {
    const definicion = JSON.parse(firma) as ReturnType<typeof aDefinicion>;
    if (!sePuedeCalcular(definicion)) return;
    const espera = setTimeout(() => calcularMutate(definicion, { onSuccess: setCostos }), ESPERA_CALCULO_MS);
    return () => clearTimeout(espera);
  }, [firma, calcularMutate]);

  /** La definición validada que espera la confirmación. */
  const [porGuardar, setPorGuardar] = useState<DefinicionProducto | null>(null);

  const enviar = handleSubmit((datos) => {
    setGenerales([]);
    setDeSeccion({});
    setPorGuardar(aDefinicion(datos, true));
  });

  function guardar(definicion: DefinicionProducto) {
    const opcionesMutacion = {
      onSuccess: (guardado: ProductoGuardado) => {
        setPorGuardar(null);
        alGuardar(guardado);
      },
      onError: (error: unknown) => {
        setPorGuardar(null);
        const errorDeApi = comoErrorDeApi(error);
        const sueltos = [...errorDeApi.erroresGenerales];
        const secciones: Record<string, string[]> = {};
        for (const [campo, mensajes] of Object.entries(errorDeApi.errores)) {
          if ((SECCIONES as readonly string[]).includes(campo)) secciones[campo] = mensajes;
          else setError(campo as Parameters<typeof setError>[0], { type: "servidor", message: mensajes[0] });
        }
        setDeSeccion(secciones);
        setGenerales(
          sueltos.length > 0 || Object.keys(errorDeApi.errores).length > 0 ? sueltos : errorDeApi.mensajes,
        );
      },
    };
    if (ficha) modificar.mutate(definicion, opcionesMutacion);
    else registrar.mutate(definicion, opcionesMutacion);
  }

  const mensajeDe = (ruta: string): string | undefined => {
    let actual: unknown = errors;
    for (const parte of ruta.split(".")) actual = (actual as Record<string, unknown> | undefined)?.[parte];
    return (actual as { message?: string } | undefined)?.message;
  };

  return (
    <>
    <form noValidate onSubmit={enviar} className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <Alerta tono="error" mensajes={generales} />

        <Seccion titulo="Datos del producto">
          <CampoTexto
            etiqueta="Nombre"
            required
            autoComplete="off"
            error={mensajeDe("nombre")}
            {...register("nombre", { required: "Ingresá el nombre." })}
          />
          <CampoAreaDeTexto etiqueta="Descripción (opcional)" maxLength={2000} {...register("descripcion")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <CampoSeleccion
                etiqueta="Categoría"
                required
                error={mensajeDe("categoriaId")}
                {...register("categoriaId", { required: "Elegí la categoría." })}
              >
                <option value="">Elegí una categoría</option>
                {opciones.categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </CampoSeleccion>
              <Boton variante="texto" className="self-start text-sm" onClick={() => setCreandoCategoria(true)}>
                + Nueva categoría
              </Boton>
            </div>
            <CampoSeleccion etiqueta="Cómo se hace" {...register("tipoProducto")}>
              <option value="Elaborado">Se elabora con una receta</option>
              <option value="Compuesto">Caja o pack: se arma con otros productos</option>
            </CampoSeleccion>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">Dónde se vende</legend>
            <CampoCasilla
              etiqueta="En la vidriera (mostrador y tienda online)"
              {...register("vendeEnVidriera")}
            />
            <CampoCasilla
              etiqueta="Como mesa dulce en pedidos personalizados"
              {...register("vendeEnMesaDulce")}
            />
            {mensajeDe("vendeEnVidriera") && (
              <p role="alert" className="text-sm font-medium text-error">
                {mensajeDe("vendeEnVidriera")}
              </p>
            )}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoTexto
              etiqueta="Unidad base del stock"
              required
              placeholder="Por ejemplo: porción o unidad"
              error={mensajeDe("unidadBase")}
              {...register("unidadBase", { required: "Ingresá la unidad base." })}
            />
            {valores.vendeEnMesaDulce && (
              <CampoTexto
                etiqueta="Escala máxima de mesa dulce"
                inputMode="numeric"
                ayuda="Las escalas van de 6 en 6 hasta este número."
                error={mensajeDe("escalaMaximaMesaDulce")}
                {...register("escalaMaximaMesaDulce")}
              />
            )}
          </div>
        </Seccion>

        <Seccion titulo="Presentaciones" errores={deSeccion.presentaciones}>
          <p className="text-sm text-ink-soft">
            Cómo se vende y a cuántas unidades base equivale cada una. Por ejemplo, «Entera» = 8 porciones.
            {valores.vendeEnMesaDulce ? ' En mesa dulce la presentación es la "Docena" (12).' : ""}
          </p>
          {presentaciones.fields.map((campo, i) => (
            <div key={campo.id} className="grid items-end gap-3 sm:grid-cols-[1fr_8rem_9rem_auto]">
              <CampoTexto
                etiqueta="Nombre"
                autoComplete="off"
                error={mensajeDe(`presentaciones.${i}.nombre`)}
                {...register(`presentaciones.${i}.nombre`, { required: "Ingresá el nombre." })}
              />
              <CampoTexto
                etiqueta="Unidades base"
                inputMode="numeric"
                error={mensajeDe(`presentaciones.${i}.unidadesBase`)}
                {...register(`presentaciones.${i}.unidadesBase`)}
              />
              <CampoTexto
                etiqueta="Precio de venta ($)"
                inputMode="decimal"
                error={mensajeDe(`presentaciones.${i}.precioVenta`)}
                {...register(`presentaciones.${i}.precioVenta`)}
              />
              <Boton
                variante="secundario"
                disabled={presentaciones.fields.length === 1}
                onClick={() => presentaciones.remove(i)}
              >
                Quitar
              </Boton>
            </div>
          ))}
          <div>
            <Boton
              variante="secundario"
              onClick={() => presentaciones.append({ nombre: "", unidadesBase: "1", precioVenta: "" })}
            >
              Agregar presentación
            </Boton>
          </div>
        </Seccion>

        {esElaborado ? (
          <Seccion titulo="Receta por escalas" errores={deSeccion.escalas}>
            <p className="text-sm text-ink-soft">
              Cada escala es una tanda: cuántas unidades base rinde, cuánto tarda y qué insumos lleva. La de
              referencia es la que se usa para calcular el costo.
            </p>
            <CampoAreaDeTexto
              etiqueta="Cómo se elabora (opcional)"
              maxLength={2000}
              {...register("descripcionElaboracion")}
            />
            {escalas.fields.map((campo, i) => (
              <div key={campo.id} className="flex flex-col gap-3 rounded-xl border border-line p-4">
                <div className="grid items-end gap-3 sm:grid-cols-[9rem_9rem_1fr_auto]">
                  <CampoTexto
                    etiqueta="Rinde (unid. base)"
                    inputMode="numeric"
                    error={mensajeDe(`escalas.${i}.unidadesRinde`)}
                    {...register(`escalas.${i}.unidadesRinde`)}
                  />
                  <CampoTexto
                    etiqueta="Horas de trabajo"
                    inputMode="decimal"
                    error={mensajeDe(`escalas.${i}.tiempoElaboracionHoras`)}
                    {...register(`escalas.${i}.tiempoElaboracionHoras`)}
                  />
                  <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                    <input
                      type="radio"
                      value={String(i)}
                      className="size-5 accent-terracotta"
                      {...register("referencia")}
                    />
                    Escala de referencia
                  </label>
                  <Boton
                    variante="secundario"
                    disabled={escalas.fields.length === 1}
                    onClick={() => {
                      escalas.remove(i);
                      setValue("referencia", "0");
                    }}
                  >
                    Quitar escala
                  </Boton>
                </div>
                <LineasDeInsumos
                  ruta={`escalas.${i}.insumos`}
                  control={control}
                  register={register}
                  setValue={setValue}
                  opciones={opciones}
                  mensajeDe={mensajeDe}
                />
              </div>
            ))}
            <div className="flex flex-wrap gap-3">
              <Boton
                variante="secundario"
                onClick={() =>
                  escalas.append({ unidadesRinde: "", tiempoElaboracionHoras: "", insumos: [insumoVacio()] })
                }
              >
                Agregar escala vacía
              </Boton>
              <Boton
                variante="secundario"
                onClick={() => {
                  // Propone una escala nueva a partir de la de referencia; las cantidades se corrigen a mano.
                  const base = valores.escalas[Number(valores.referencia)] ?? valores.escalas[0];
                  escalas.append({
                    ...base,
                    unidadesRinde: "",
                    insumos: base.insumos.map((l) => ({ ...l })),
                  });
                }}
              >
                Copiar la escala de referencia
              </Boton>
            </div>
          </Seccion>
        ) : (
          <>
            <Seccion titulo="Productos que la componen" errores={deSeccion.componentes}>
              {componentes.fields.map((campo, i) => (
                <div key={campo.id} className="grid items-end gap-3 sm:grid-cols-[1fr_9rem_auto]">
                  <CampoSeleccion
                    etiqueta="Producto"
                    error={mensajeDe(`componentes.${i}.productoId`)}
                    {...register(`componentes.${i}.productoId`)}
                  >
                    <option value="">Elegí un producto</option>
                    {opciones.productosParaComponer
                      .filter((p) => p.id !== ficha?.id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} (en {p.unidadBase})
                        </option>
                      ))}
                  </CampoSeleccion>
                  <CampoTexto
                    etiqueta="Cantidad"
                    inputMode="numeric"
                    error={mensajeDe(`componentes.${i}.cantidad`)}
                    {...register(`componentes.${i}.cantidad`)}
                  />
                  <Boton variante="secundario" onClick={() => componentes.remove(i)}>
                    Quitar
                  </Boton>
                </div>
              ))}
              <div>
                <Boton
                  variante="secundario"
                  onClick={() => componentes.append({ productoId: "", cantidad: "1" })}
                >
                  Agregar producto
                </Boton>
              </div>
            </Seccion>
            <Seccion titulo="Insumos adicionales (opcional)" errores={deSeccion.insumosAdicionales}>
              <p className="text-sm text-ink-soft">Por ejemplo, la caja o el moño.</p>
              {adicionales.fields.length > 0 ? (
                <LineasDeInsumos
                  ruta="insumosAdicionales"
                  control={control}
                  register={register}
                  setValue={setValue}
                  opciones={opciones}
                  mensajeDe={mensajeDe}
                />
              ) : (
                <div>
                  <Boton variante="secundario" onClick={() => adicionales.append(insumoVacio())}>
                    Agregar insumo adicional
                  </Boton>
                </div>
              )}
            </Seccion>
          </>
        )}

        <Seccion titulo="Costos y margen">
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoTexto
              etiqueta="Gastos indirectos (%)"
              inputMode="decimal"
              ayuda="Sobre ingredientes más mano de obra (luz, gas, alquiler…)."
              error={mensajeDe("porcentajeGastosIndirectos")}
              {...register("porcentajeGastosIndirectos")}
            />
            <CampoTexto
              etiqueta="Margen de ganancia (%)"
              inputMode="decimal"
              ayuda="Sobre el costo: da el precio base que se propone."
              error={mensajeDe("porcentajeMargen")}
              {...register("porcentajeMargen")}
            />
          </div>
        </Seccion>

        <div className="flex flex-wrap gap-3">
          <Boton type="submit" cargando={guardando}>
            {ficha ? "Guardar cambios" : "Guardar producto"}
          </Boton>
          <Boton variante="secundario" onClick={alCancelar} disabled={guardando}>
            Cancelar
          </Boton>
        </div>
      </div>

      <aside className="lg:sticky lg:top-4 lg:self-start">
        <PanelDeCostos
          costos={costos}
          calculando={calcular.isPending}
          valorHora={opciones.costoManoObraHora}
          alUsarPrecioBase={(indice, precio) =>
            setValue(`presentaciones.${indice}.precioVenta`, String(precio).replace(".", ","), {
              shouldDirty: true,
            })
          }
        />
      </aside>
      <ConfirmarAccion
        abierto={porGuardar !== null}
        titulo={ficha ? `¿Guardar los cambios de ${ficha.nombre}?` : "¿Guardar el producto?"}
        textoConfirmar={ficha ? "Sí, guardar cambios" : "Sí, guardar producto"}
        cargando={guardando}
        alConfirmar={() => porGuardar && guardar(porGuardar)}
        alCancelar={() => setPorGuardar(null)}
      >
        {porGuardar && (
          <>
            <ResumenDeDatos
              filas={[
                ["Nombre", porGuardar.nombre],
                ["Categoría", opciones.categorias.find((c) => c.id === porGuardar.categoriaId)?.nombre ?? ""],
                [
                  "Se vende en",
                  [porGuardar.vendeEnVidriera && "Vidriera", porGuardar.vendeEnMesaDulce && "Mesa dulce"]
                    .filter(Boolean)
                    .join(" y "),
                ],
                [
                  "Cómo se hace",
                  porGuardar.tipoProducto === "Elaborado"
                    ? `Receta con ${porGuardar.escalas?.length ?? 0} escala(s)`
                    : `Caja o pack con ${porGuardar.componentes?.length ?? 0} producto(s)`,
                ],
                [
                  "Presentaciones",
                  porGuardar.presentaciones
                    .map((p) =>
                      p.precioVenta === undefined ? p.nombre : `${p.nombre}: ${formatearPrecio(p.precioVenta)}`,
                    )
                    .join(" · "),
                ],
              ]}
            />
            <p className="text-sm text-ink-soft">
              El costo y el precio de venta quedan en el historial de precios. Las ventas y pedidos ya registrados
              conservan su precio.
            </p>
          </>
        )}
      </ConfirmarAccion>
    </form>
    {/* Fuera del formulario del producto: el diálogo tiene su propio formulario. */}
    <DialogoCategoria
      abierto={creandoCategoria}
      alCerrar={() => setCreandoCategoria(false)}
      alGuardar={(categoria) => {
        categoriaNueva.current = categoria.id;
      }}
    />
    </>
  );
}

function Seccion({
  titulo,
  errores = [],
  children,
}: {
  titulo: string;
  errores?: string[];
  children: React.ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-xl border border-line p-5">
      <legend className="px-1 font-serif text-xl">{titulo}</legend>
      <Alerta tono="error" mensajes={errores} />
      {children}
    </fieldset>
  );
}

/** Los insumos de una escala (o los adicionales de una caja), con su cantidad y su unidad. */
function LineasDeInsumos({
  ruta,
  control,
  register,
  setValue,
  opciones,
  mensajeDe,
}: {
  ruta: `escalas.${number}.insumos` | "insumosAdicionales";
  control: Control<ValoresProducto>;
  register: UseFormRegister<ValoresProducto>;
  setValue: UseFormSetValue<ValoresProducto>;
  opciones: OpcionesDeProducto;
  mensajeDe: (ruta: string) => string | undefined;
}) {
  const lineas = useFieldArray({ control, name: ruta });
  const valores = useWatch({ control, name: ruta });
  const porId = new Map(opciones.insumos.map((i) => [i.id, i]));

  return (
    <div className="flex flex-col gap-3">
      {lineas.fields.map((campo, j) => {
        const elegido = porId.get(valores?.[j]?.insumoId ?? "");
        return (
          <div key={campo.id} className="grid items-end gap-3 sm:grid-cols-[1fr_8rem_7rem_auto]">
            <CampoSeleccion
              etiqueta="Insumo"
              error={mensajeDe(`${ruta}.${j}.insumoId`)}
              {...register(`${ruta}.${j}.insumoId`, {
                onChange: (evento: { target: { value: string } }) =>
                  // Al elegir el insumo se propone su propia unidad.
                  setValue(`${ruta}.${j}.unidadMedidaId`, porId.get(evento.target.value)?.unidad.id ?? ""),
              })}
            >
              <option value="">Elegí un insumo</option>
              {opciones.insumos.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.nombre}
                  {i.precioVigente === null ? " (sin precio)" : ""}
                </option>
              ))}
            </CampoSeleccion>
            <CampoTexto
              etiqueta="Cantidad"
              inputMode="decimal"
              error={mensajeDe(`${ruta}.${j}.cantidad`)}
              {...register(`${ruta}.${j}.cantidad`)}
            />
            {/* Se vuelve a montar al cambiar de insumo: así toma la unidad propuesta cuando ya existen sus opciones. */}
            <CampoSeleccion
              key={elegido?.id ?? "sin-insumo"}
              etiqueta="Unidad"
              error={mensajeDe(`${ruta}.${j}.unidadMedidaId`)}
              {...register(`${ruta}.${j}.unidadMedidaId`)}
            >
              <option value="">—</option>
              {(elegido?.unidadesPermitidas ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.sigla}
                </option>
              ))}
            </CampoSeleccion>
            <Boton variante="secundario" onClick={() => lineas.remove(j)}>
              Quitar
            </Boton>
          </div>
        );
      })}
      <div>
        <Boton variante="secundario" onClick={() => lineas.append(insumoVacio())}>
          Agregar insumo
        </Boton>
      </div>
    </div>
  );
}
