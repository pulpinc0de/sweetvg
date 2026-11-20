"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoTexto } from "@/components/ui/Campo";
import { ConfirmarAccion, ResumenDeCambios } from "@/components/ui/ConfirmarAccion";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useConfigurarUmbrales, useDarDeBajaInsumo, useInsumo, useReactivarInsumo } from "@/hooks/useInsumos";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { aplicarErroresDelServidor, comoTexto } from "@/lib/formularios";
import type { InsumoFicha, InventarioActualizado } from "@/types/inventario";
import { formatearPrecio } from "@/lib/formatos";
import { formatearCantidad, leerCantidad, validarCantidad } from "./cantidades";
import { FormularioEntradaLote } from "./FormularioEntradaLote";
import { FormularioInsumo } from "./FormularioInsumo";
import { FormularioMovimiento } from "./FormularioMovimiento";
import { LotesDelInsumo } from "./LotesDelInsumo";
import { RecetasDelInsumo } from "./RecetasDelInsumo";

const VOLVER = (
  <Link href="/panel/insumos" className="text-sm font-semibold text-terracotta-text hover:underline">
    ← Volver a insumos
  </Link>
);

type Modo = "ver" | "editar" | "umbrales" | "lote" | "movimiento";

/** Lee el identificador de la dirección. Va aparte para poder envolverlo en `Suspense`. */
export function FichaInsumoPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <FichaInsumo id={id} />;
}

export function FichaInsumo({ id }: { id: string }) {
  const consulta = useInsumo(id);
  const parametros = useSearchParams();
  const recienCreado = parametros.get("alta") === "1";
  // Desde Lotes Próximos a Vencer se llega con el lote vencido a dar de baja ya elegido.
  const loteADarDeBaja = parametros.get("baja") ?? undefined;
  const [modo, setModo] = useState<Modo>(loteADarDeBaja ? "movimiento" : "ver");
  const [avisos, setAvisos] = useState<string[]>([]);
  const [alertas, setAlertas] = useState<string[]>([]);
  // Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos.
  const esAdministrador = useSesion().data?.rol === "Administrador";

  if (consulta.isPending) return <Cargando texto="Cargando la ficha…" />;

  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <div className="flex flex-col gap-4">
        {VOLVER}
        {error.status === 404 ? (
          <EstadoVacio
            titulo="No encontramos este insumo"
            texto="Puede que la dirección esté mal escrita. Buscalo de nuevo desde el listado."
          />
        ) : (
          <EstadoError
            mensajes={error.mensajes}
            alReintentar={error.status === 403 ? undefined : () => void consulta.refetch()}
          />
        )}
      </div>
    );
  }

  const ficha = consulta.data;
  const terminar = (mensaje: string, alertasDelServidor: string[] = []) => {
    setModo("ver");
    setAvisos([mensaje]);
    setAlertas(alertasDelServidor);
  };
  const abrir = (nuevo: Modo) => {
    setAvisos([]);
    setAlertas([]);
    setModo(nuevo);
  };

  return (
    <section className="flex flex-col gap-6">
      {VOLVER}
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl">{ficha.nombre}</h1>
        <Insignia tono={ficha.activo ? "ok" : "apagado"}>{ficha.activo ? "Activo" : "Dado de baja"}</Insignia>
        {esAdministrador && (
          <Link
            href={`/panel/historico-precios?insumo=${ficha.id}`}
            className="text-sm font-semibold text-terracotta-text hover:underline"
          >
            Ver histórico de precios
          </Link>
        )}
      </header>

      {recienCreado && avisos.length === 0 && <Alerta tono="exito" mensajes={["El insumo se registró."]} />}
      <Alerta tono="exito" mensajes={avisos} />
      <Alerta tono="error" mensajes={alertas} />

      {modo === "editar" && (
        <FormularioInsumo
          ficha={ficha}
          alCancelar={() => setModo("ver")}
          alGuardar={() => terminar("Los cambios se guardaron.")}
        />
      )}
      {modo === "umbrales" && (
        <FormularioUmbrales
          ficha={ficha}
          alCancelar={() => setModo("ver")}
          alGuardar={(resultado) => terminar("Las alertas de stock se guardaron.", resultado.avisos)}
        />
      )}
      {modo === "lote" && (
        <FormularioEntradaLote
          ficha={ficha}
          alCancelar={() => setModo("ver")}
          alGuardar={(resultado) => terminar("La entrada de lote se registró.", resultado.avisos)}
        />
      )}
      {modo === "movimiento" && (
        <FormularioMovimiento
          ficha={ficha}
          loteInicial={loteADarDeBaja}
          alCancelar={() => setModo("ver")}
          alGuardar={(resultado) => terminar("El movimiento se registró.", resultado.avisos)}
        />
      )}
      {modo === "ver" && (
        <>
          <DatosDelInsumo ficha={ficha} />
          <AccionesDeStock
            ficha={ficha}
            alRegistrarLote={() => abrir("lote")}
            alRegistrarMovimiento={() => abrir("movimiento")}
          />
          {esAdministrador && (
            <Acciones
              ficha={ficha}
              alEditar={() => abrir("editar")}
              alConfigurar={() => abrir("umbrales")}
              alTerminar={setAvisos}
            />
          )}
          <LotesDelInsumo ficha={ficha} />
          <RecetasDelInsumo ficha={ficha} puedeAbrirProductos={esAdministrador} />
        </>
      )}
    </section>
  );
}

function DatosDelInsumo({ ficha }: { ficha: InsumoFicha }) {
  const sigla = ficha.unidad.sigla;
  const datos: [string, string][] = [
    ["Stock actual", formatearCantidad(ficha.stockActual, sigla)],
    [
      "Precio vigente",
      ficha.precioVigente === null
        ? "Sin precio: todavía no ingresó ningún lote"
        : `${formatearPrecio(ficha.precioVigente)} por ${sigla}`,
    ],
    ["Descripción", comoTexto(ficha.descripcion, "Sin descripción")],
    ["Unidad de medida", `${ficha.unidad.nombre} (${sigla})`],
    ["Perecedero", ficha.esPerecedero ? "Sí: cada lote necesita fecha de vencimiento" : "No"],
    ["Proveedores", ficha.proveedores.length > 0 ? "" : "Sin asignar"],
    ["Stock mínimo", formatearCantidad(ficha.stockMinimo, sigla, "Sin umbral")],
    ["Stock máximo", formatearCantidad(ficha.stockMaximo, sigla, "Sin umbral")],
  ];
  return (
    <dl className="grid max-w-2xl gap-x-6 gap-y-3 rounded-xl border border-line bg-paper p-5 sm:grid-cols-[11rem_1fr]">
      {datos.map(([titulo, valor]) => (
        <div key={titulo} className="contents">
          <dt className="text-sm font-semibold text-ink-soft">{titulo}</dt>
          <dd className="whitespace-pre-line break-words">
            {titulo === "Proveedores" && ficha.proveedores.length > 0 ? (
              <ul className="flex flex-col gap-0.5">
                {ficha.proveedores.map((proveedor) => (
                  <li key={proveedor.id}>
                    <Link
                      href={`/panel/proveedores/${proveedor.id}`}
                      className="text-terracotta-text hover:underline"
                    >
                      {proveedor.nombre}
                    </Link>
                    {proveedor.activo ? "" : " (dado de baja: no recibe cotizaciones)"}
                  </li>
                ))}
              </ul>
            ) : (
              valor
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Entrada de lote y movimientos: los registran el Administrador y el Empleado. */
function AccionesDeStock({
  ficha,
  alRegistrarLote,
  alRegistrarMovimiento,
}: {
  ficha: InsumoFicha;
  alRegistrarLote: () => void;
  alRegistrarMovimiento: () => void;
}) {
  const { registrarLote, registrarMovimiento } = ficha.restricciones;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <Boton disabled={Boolean(registrarLote)} onClick={alRegistrarLote}>
          Registrar entrada de lote
        </Boton>
        <Boton variante="secundario" disabled={Boolean(registrarMovimiento)} onClick={alRegistrarMovimiento}>
          Registrar movimiento
        </Boton>
      </div>
      {/* El servidor explica por qué una acción no está disponible. */}
      {ficha.activo && registrarMovimiento && (
        <p className="max-w-xl text-sm text-ink-soft">{registrarMovimiento}</p>
      )}
    </div>
  );
}

function Acciones({
  ficha,
  alEditar,
  alConfigurar,
  alTerminar,
}: {
  ficha: InsumoFicha;
  alEditar: () => void;
  alConfigurar: () => void;
  alTerminar: (mensajes: string[]) => void;
}) {
  const [abierta, setAbierta] = useState<"baja" | "reactivar" | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const baja = useDarDeBajaInsumo(ficha.id);
  const reactivar = useReactivarInsumo(ficha.id);
  const ocupado = baja.isPending || reactivar.isPending;
  const { modificar, configurarUmbrales, darDeBaja } = ficha.restricciones;

  function cerrar() {
    setAbierta(null);
    setErrores([]);
  }

  const alFallar = (error: unknown) => setErrores(comoErrorDeApi(error).mensajes);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {ficha.activo ? (
          <>
            <Boton variante="secundario" disabled={Boolean(modificar)} onClick={alEditar}>
              Modificar insumo
            </Boton>
            <Boton variante="secundario" disabled={Boolean(configurarUmbrales)} onClick={alConfigurar}>
              Configurar alertas
            </Boton>
            <Boton variante="peligro" disabled={Boolean(darDeBaja)} onClick={() => setAbierta("baja")}>
              Dar de baja insumo
            </Boton>
          </>
        ) : (
          <Boton onClick={() => setAbierta("reactivar")}>Reactivar insumo</Boton>
        )}
      </div>
      {/* El servidor explica por qué una acción no está disponible. */}
      {ficha.activo && darDeBaja && <p className="max-w-xl text-sm text-ink-soft">{darDeBaja}</p>}

      <Dialogo
        abierto={abierta === "baja"}
        titulo={`¿Dar de baja ${ficha.nombre}?`}
        alCerrar={cerrar}
        bloqueado={ocupado}
      >
        <p>
          No se va a poder usar en recetas nuevas ni registrar lotes, y no va a pedir cotizaciones. Sus lotes,
          movimientos y precios se conservan, y podés reactivarlo más adelante.
        </p>
        <Alerta tono="error" mensajes={errores} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar} disabled={ocupado}>
            Cancelar
          </Boton>
          <Boton
            variante="peligro"
            cargando={baja.isPending}
            onClick={() =>
              baja.mutate(undefined, {
                onError: alFallar,
                onSuccess: () => {
                  cerrar();
                  alTerminar(["El insumo se dio de baja."]);
                },
              })
            }
          >
            Confirmar baja
          </Boton>
        </div>
      </Dialogo>

      <Dialogo
        abierto={abierta === "reactivar"}
        titulo={`¿Reactivar ${ficha.nombre}?`}
        alCerrar={cerrar}
        bloqueado={ocupado}
      >
        <p>Vuelve a poder usarse en recetas y registrar lotes, con las mismas alertas de stock que tenía.</p>
        <Alerta tono="error" mensajes={errores} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar} disabled={ocupado}>
            Cancelar
          </Boton>
          <Boton
            cargando={reactivar.isPending}
            onClick={() =>
              reactivar.mutate(undefined, {
                onError: alFallar,
                onSuccess: (resultado) => {
                  cerrar();
                  alTerminar(
                    resultado.aviso
                      ? ["El insumo se reactivó.", resultado.aviso]
                      : ["El insumo se reactivó."],
                  );
                },
              })
            }
          >
            Reactivar insumo
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}

interface ValoresUmbrales {
  stockMinimo: string;
  stockMaximo: string;
}

/** Configurar Umbrales de Stock: el mínimo dispara la cotización y el máximo marca hasta dónde reponer. */
function FormularioUmbrales({
  ficha,
  alGuardar,
  alCancelar,
}: {
  ficha: InsumoFicha;
  alGuardar: (resultado: InventarioActualizado) => void;
  alCancelar: () => void;
}) {
  const [generales, setGenerales] = useState<string[]>([]);
  const configurar = useConfigurarUmbrales(ficha.id);
  const formulario = useForm<ValoresUmbrales>({
    defaultValues: {
      stockMinimo: ficha.stockMinimo === null ? "" : String(ficha.stockMinimo).replace(".", ","),
      stockMaximo: ficha.stockMaximo === null ? "" : String(ficha.stockMaximo).replace(".", ","),
    },
  });
  const {
    register,
    formState: { errors },
  } = formulario;
  const sigla = ficha.unidad.sigla;
  const obligatorio = (texto: string) =>
    texto.trim() === "" ? "Este dato es obligatorio." : validarCantidad(texto);
  const [porGuardar, setPorGuardar] = useState<ValoresUmbrales | null>(null);
  const comoTexto = (valor: number | null) => (valor === null ? "Sin definir" : `${valor.toLocaleString("es-AR")} ${sigla}`);

  function guardar(valores: ValoresUmbrales) {
    configurar.mutate(
      {
        stockMinimo: leerCantidad(valores.stockMinimo) ?? 0,
        stockMaximo: leerCantidad(valores.stockMaximo) ?? 0,
      },
      {
        onSuccess: (resultado) => {
          setPorGuardar(null);
          alGuardar(resultado);
        },
        onError: (error) => {
          setPorGuardar(null);
          setGenerales(aplicarErroresDelServidor(error, formulario.setError, ["stockMinimo", "stockMaximo"]));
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
      <h2 className="font-serif text-2xl">Alertas de stock</h2>
      <p className="text-ink-soft">
        Cuando el stock baja del mínimo, se le pide cotización al proveedor principal por lo que falta para
        llegar al máximo.
      </p>
      <Alerta tono="error" mensajes={generales} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          etiqueta={`Stock mínimo (${sigla})`}
          inputMode="decimal"
          autoComplete="off"
          required
          error={errors.stockMinimo?.message}
          {...register("stockMinimo", { validate: obligatorio })}
        />
        <CampoTexto
          etiqueta={`Stock máximo (${sigla})`}
          inputMode="decimal"
          autoComplete="off"
          required
          error={errors.stockMaximo?.message}
          {...register("stockMaximo", { validate: obligatorio })}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" cargando={configurar.isPending}>
          Guardar umbrales
        </Boton>
        <Boton variante="secundario" onClick={alCancelar} disabled={configurar.isPending}>
          Cancelar
        </Boton>
      </div>
      <ConfirmarAccion
        abierto={porGuardar !== null}
        titulo={`¿Guardar las alertas de stock de ${ficha.nombre}?`}
        textoConfirmar="Sí, guardar umbrales"
        cargando={configurar.isPending}
        alConfirmar={() => porGuardar && guardar(porGuardar)}
        alCancelar={() => setPorGuardar(null)}
      >
        {porGuardar && (
          <ResumenDeCambios
            filas={[
              ["Stock mínimo", comoTexto(ficha.stockMinimo), comoTexto(leerCantidad(porGuardar.stockMinimo) ?? null)],
              ["Stock máximo", comoTexto(ficha.stockMaximo), comoTexto(leerCantidad(porGuardar.stockMaximo) ?? null)],
            ]}
          />
        )}
      </ConfirmarAccion>
    </form>
  );
}
