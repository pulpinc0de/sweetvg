"use client";

import { useState } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoTexto } from "@/components/ui/Campo";
import { ConfirmarAccion, ResumenDeCambios } from "@/components/ui/ConfirmarAccion";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useGuardarParametros, useParametros } from "@/hooks/useParametros";
import { comoErrorDeApi } from "@/lib/errores";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type { GrupoDeParametros, Parametro } from "@/types/parametros";

type Valores = Record<string, string>;

const FORMATO_DE_NUMERO = /^\d+([.,]\d+)?$/;

/** Cómo se escribe un número en la pantalla: con coma decimal. */
const comoTexto = (valor: number): string => String(valor).replace(".", ",");
const comoNumero = (texto: string): number => Number(texto.trim().replace(",", "."));

const formato = (n: number) => n.toLocaleString("es-AR");

function valoresDe(parametros: Parametro[]): Valores {
  return Object.fromEntries(parametros.map((p) => [p.clave, comoTexto(p.valor)]));
}

/** Los grupos en el orden en que los informa el servidor. */
function agruparPorGrupo(parametros: Parametro[]): [GrupoDeParametros, Parametro[]][] {
  const grupos = new Map<GrupoDeParametros, Parametro[]>();
  for (const parametro of parametros) {
    grupos.set(parametro.grupo, [...(grupos.get(parametro.grupo) ?? []), parametro]);
  }
  return [...grupos];
}

/** Parámetros del sistema: se ven todos juntos, agrupados, y se guardan solo los que cambian. */
export function ParametrosDelSistema() {
  const consulta = useParametros();

  if (consulta.isPending) return <Cargando texto="Cargando los parámetros…" />;
  if (consulta.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  }
  return <Formulario parametros={consulta.data} />;
}

function Formulario({ parametros }: { parametros: Parametro[] }) {
  const guardar = useGuardarParametros();
  const [generales, setGenerales] = useState<string[]>([]);
  const [guardado, setGuardado] = useState(false);
  const [sinCambios, setSinCambios] = useState(false);
  const formulario = useForm<Valores>({ defaultValues: valoresDe(parametros) });
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = formulario;
  const claves = parametros.map((p) => p.clave);
  /** Solo los parámetros que cambian, esperando la confirmación. */
  const [porGuardar, setPorGuardar] = useState<Record<string, number> | null>(null);

  function alEnviar(valores: Valores) {
    setGenerales([]);
    setGuardado(false);
    // Solo se mandan los parámetros que cambiaron.
    const cambios: Record<string, number> = {};
    for (const parametro of parametros) {
      const nuevo = comoNumero(valores[parametro.clave]);
      if (nuevo !== parametro.valor) cambios[parametro.clave] = nuevo;
    }
    if (Object.keys(cambios).length === 0) {
      setSinCambios(true);
      return;
    }
    setSinCambios(false);
    setPorGuardar(cambios);
  }

  function confirmar(cambios: Record<string, number>) {
    guardar.mutate(cambios, {
      onSuccess: (actualizados) => {
        setPorGuardar(null);
        reset(valoresDe(actualizados));
        setGuardado(true);
      },
      onError: (error) => {
        setPorGuardar(null);
        setGenerales(aplicarErroresDelServidor(error, setError, claves));
      },
    });
  }

  const conUnidad = (parametro: Parametro, valor: number) =>
    `${formato(valor)}${parametro.unidad ? ` ${parametro.unidad}` : ""}`;

  function descartar() {
    reset(valoresDe(parametros));
    setGenerales([]);
    setGuardado(false);
    setSinCambios(false);
  }

  return (
    <section aria-labelledby="titulo-parametros" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 id="titulo-parametros" className="font-serif text-3xl">
          Parámetros del sistema
        </h1>
        <p className="text-ink-soft">
          Acá se definen los plazos, los precios y las alertas. Cada cambio vale desde que lo
          guardás; lo que ya se hizo conserva los valores con los que se hizo.
        </p>
      </header>

      <form noValidate onSubmit={handleSubmit(alEnviar)} className="flex max-w-3xl flex-col gap-8">
        {agruparPorGrupo(parametros).map(([grupo, delGrupo]) => (
          <fieldset key={grupo} className="flex flex-col gap-4 rounded-2xl border border-border p-5">
            <legend className="px-2 font-serif text-xl">{grupo}</legend>
            {delGrupo.map((parametro) => (
              <CampoDeParametro
                key={parametro.clave}
                parametro={parametro}
                error={errors[parametro.clave]?.message}
                registro={register(parametro.clave, {
                  required: "Ingresá un valor.",
                  validate: (texto) =>
                    FORMATO_DE_NUMERO.test(texto.trim()) || "Ingresá un número.",
                  onChange: () => {
                    setGuardado(false);
                    setSinCambios(false);
                  },
                })}
              />
            ))}
          </fieldset>
        ))}

        <div className="flex flex-col gap-3">
          <Alerta tono="error" mensajes={generales} />
          {guardado && <Alerta tono="exito">Guardamos los parámetros.</Alerta>}
          {sinCambios && <Alerta tono="info">No hay cambios para guardar.</Alerta>}
          <div className="flex flex-wrap gap-3">
            <Boton type="submit" cargando={guardar.isPending}>
              Guardar cambios
            </Boton>
            <Boton
              variante="secundario"
              onClick={descartar}
              disabled={guardar.isPending || !isDirty}
            >
              Descartar cambios
            </Boton>
          </div>
        </div>
        <ConfirmarAccion
          abierto={porGuardar !== null}
          titulo="¿Guardar los parámetros?"
          textoConfirmar="Sí, guardar cambios"
          cargando={guardar.isPending}
          alConfirmar={() => porGuardar && confirmar(porGuardar)}
          alCancelar={() => setPorGuardar(null)}
        >
          {porGuardar && (
            <>
              <ResumenDeCambios
                filas={parametros
                  .filter((p) => p.clave in porGuardar)
                  .map((p) => [p.etiqueta, conUnidad(p, p.valor), conUnidad(p, porGuardar[p.clave])])}
              />
              <p className="text-sm text-ink-soft">
                Los cambios valen desde ahora; lo que ya se registró conserva los valores anteriores.
              </p>
            </>
          )}
        </ConfirmarAccion>
      </form>
    </section>
  );
}

function CampoDeParametro({
  parametro,
  error,
  registro,
}: {
  parametro: Parametro;
  error?: string;
  registro: UseFormRegisterReturn;
}) {
  const unidad = parametro.unidad ? ` (${parametro.unidad})` : "";
  return (
    <div className="flex flex-col gap-1.5">
      <CampoTexto
        etiqueta={`${parametro.etiqueta}${unidad}`}
        inputMode={parametro.entero ? "numeric" : "decimal"}
        autoComplete="off"
        error={error}
        ayuda={`${parametro.descripcion} Entre ${formato(parametro.minimo)} y ${formato(parametro.maximo)}.`}
        {...registro}
      />
      {parametro.nota && (
        <p className="rounded-xl bg-muted px-3 py-2 text-sm font-medium text-ink">{parametro.nota}</p>
      )}
    </div>
  );
}
