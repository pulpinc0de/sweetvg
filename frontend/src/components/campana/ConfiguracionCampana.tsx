"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoAreaDeTexto, CampoCasilla, CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { ConfirmarAccion, ResumenDeCambios } from "@/components/ui/ConfirmarAccion";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import {
  useCampana,
  useDestinatariosCampana,
  useEjecutarCampana,
  useGuardarCampana,
  useVistaPreviaCampana,
} from "@/hooks/useCampana";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento } from "@/lib/formatos";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type {
  ConfiguracionCampana as Configuracion,
  DatosCampana,
  ResultadoEjecucion,
  TipoMensajeCampana,
} from "@/types/campana";

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

interface Valores {
  umbralInactividadDias: string;
  diasSeguimiento: string;
  diaEjecucion: string;
  horaEjecucion: string;
  plantillaCorreo: string;
  plantillaCorreoSinCompras: string;
  activa: boolean;
}

const CAMPOS: (keyof Valores)[] = [
  "umbralInactividadDias",
  "diasSeguimiento",
  "diaEjecucion",
  "horaEjecucion",
  "plantillaCorreo",
  "plantillaCorreoSinCompras",
  "activa",
];

const valoresDe = (c: Configuracion): Valores => ({
  umbralInactividadDias: String(c.umbralInactividadDias),
  diasSeguimiento: String(c.diasSeguimiento),
  diaEjecucion: String(c.diaEjecucion),
  horaEjecucion: c.horaEjecucion,
  plantillaCorreo: c.plantillaCorreo,
  plantillaCorreoSinCompras: c.plantillaCorreoSinCompras,
  activa: c.activa,
});

const ENTERO = /^\d+$/;

/** Configurar Campaña de Reactivación de Clientes (MI-03). */
export function ConfiguracionCampana() {
  const consulta = useCampana();
  if (consulta.isPending) return <Cargando texto="Cargando la campaña…" />;
  if (consulta.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  }
  return <Pantalla configuracion={consulta.data} />;
}

function Pantalla({ configuracion }: { configuracion: Configuracion }) {
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Campaña de reactivación</h1>
        <p className="text-ink-soft">
          Cada semana, el sistema les escribe a los clientes que hace tiempo no compran y a los que se
          registraron y todavía no hicieron su primera compra. Después mide quién volvió.
        </p>
      </header>
      <EstadoDeLaCampana configuracion={configuracion} />
      <FormularioCampana configuracion={configuracion} />
      <EjecutarAhora activa={configuracion.activa} />
      <UltimasEjecuciones configuracion={configuracion} />
    </div>
  );
}

function EstadoDeLaCampana({ configuracion }: { configuracion: Configuracion }) {
  return (
    <section
      aria-label="Estado de la campaña"
      className={`flex flex-col gap-1 rounded-xl border p-5 ${
        configuracion.activa ? "border-ok/40 bg-ok-bg text-ok" : "border-line bg-paper text-ink-soft"
      }`}
    >
      <p className="font-semibold">{configuracion.activa ? "Campaña activa" : "Campaña desactivada"}</p>
      <p className="text-sm">
        {configuracion.proximaEjecucion
          ? `Próxima ejecución: ${formatearMomento(configuracion.proximaEjecucion)} h.`
          : "No se va a ejecutar hasta que la actives."}
      </p>
    </section>
  );
}

function FormularioCampana({ configuracion }: { configuracion: Configuracion }) {
  const guardar = useGuardarCampana();
  const [generales, setGenerales] = useState<string[]>([]);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState(false);
  const vista = useVistaPreviaCampana();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    getValues,
    formState: { errors },
  } = useForm<Valores>({ defaultValues: valoresDe(configuracion) });
  const [porGuardar, setPorGuardar] = useState<{ valores: Valores; datos: DatosCampana } | null>(null);

  function alEnviar(valores: Valores) {
    setGenerales([]);
    setMensaje(null);
    const datos: DatosCampana = {
      umbralInactividadDias: Number(valores.umbralInactividadDias),
      diasSeguimiento: Number(valores.diasSeguimiento),
      diaEjecucion: Number(valores.diaEjecucion),
      horaEjecucion: valores.horaEjecucion,
      plantillaCorreo: valores.plantillaCorreo,
      plantillaCorreoSinCompras: valores.plantillaCorreoSinCompras,
      activa: valores.activa,
    };
    setPorGuardar({ valores, datos });
  }

  function confirmar(datos: DatosCampana) {
    guardar.mutate(datos, {
      onSuccess: (guardada) => {
        setPorGuardar(null);
        reset(valoresDe(guardada));
        setMensaje(guardada.mensaje);
      },
      onError: (error) => {
        setPorGuardar(null);
        setGenerales(aplicarErroresDelServidor(error, setError, CAMPOS));
      },
    });
  }

  const anteriores = valoresDe(configuracion);
  const dias = (texto: string) => `${texto.trim()} días`;
  const momento = (v: Valores) => `${DIAS[Number(v.diaEjecucion) - 1] ?? ""} ${v.horaEjecucion}`;
  const plantilla = (antes: string, despues: string) => (antes === despues ? "Sin cambios" : "Modificado");

  function previsualizar(tipo: TipoMensajeCampana) {
    const plantilla = getValues(tipo === "SinCompras" ? "plantillaCorreoSinCompras" : "plantillaCorreo");
    setVistaPrevia(true);
    vista.mutate({ tipo, plantilla });
  }

  const entero = (texto: string) => ENTERO.test(texto.trim()) || "Escribí una cantidad entera de días.";
  const variables = (lista: string[]) => `Podés usar ${lista.map((v) => `{${v}}`).join(" y ")}.`;

  return (
    <form noValidate onSubmit={handleSubmit(alEnviar)} className="flex max-w-3xl flex-col gap-6">
      <fieldset className="flex flex-col gap-4 rounded-xl border border-line p-5">
        <legend className="px-2 font-serif text-xl">Cuándo y a quién</legend>
        <CampoCasilla
          etiqueta="Campaña activa (se ejecuta sola el día y la hora elegidos)"
          {...register("activa")}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto
            etiqueta="Días sin compras para escribirle"
            inputMode="numeric"
            ayuda="Mínimo 7. A quien nunca compró se le cuentan desde que se registró."
            error={errors.umbralInactividadDias?.message}
            {...register("umbralInactividadDias", {
              required: "Escribí la cantidad de días.",
              validate: entero,
            })}
          />
          <CampoTexto
            etiqueta="Plazo de seguimiento (días)"
            inputMode="numeric"
            ayuda="Si compra dentro de este plazo después del correo, cuenta como reactivado."
            error={errors.diasSeguimiento?.message}
            {...register("diasSeguimiento", { required: "Escribí la cantidad de días.", validate: entero })}
          />
          <CampoSeleccion
            etiqueta="Día de ejecución"
            error={errors.diaEjecucion?.message}
            {...register("diaEjecucion")}
          >
            {DIAS.map((dia, i) => (
              <option key={dia} value={String(i + 1)}>
                {dia}
              </option>
            ))}
          </CampoSeleccion>
          <CampoTexto
            etiqueta="Hora de ejecución"
            type="time"
            error={errors.horaEjecucion?.message}
            {...register("horaEjecucion", { required: "Elegí una hora." })}
          />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-xl border border-line p-5">
        <legend className="px-2 font-serif text-xl">Mensajes</legend>
        <div className="flex flex-col gap-2">
          <CampoAreaDeTexto
            etiqueta="Para quien hace tiempo no compra"
            rows={6}
            ayuda={variables(configuracion.variables.inactivos)}
            error={errors.plantillaCorreo?.message}
            {...register("plantillaCorreo")}
          />
          <div>
            <Boton variante="secundario" onClick={() => previsualizar("Inactivo")}>
              Previsualizar este correo
            </Boton>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <CampoAreaDeTexto
            etiqueta="Para quien se registró y nunca compró"
            rows={6}
            ayuda={variables(configuracion.variables.sinCompras)}
            error={errors.plantillaCorreoSinCompras?.message}
            {...register("plantillaCorreoSinCompras")}
          />
          <div>
            <Boton variante="secundario" onClick={() => previsualizar("SinCompras")}>
              Previsualizar este correo
            </Boton>
          </div>
        </div>
        <p className="text-sm text-ink-soft">
          Dejá una línea en blanco para separar párrafos. Al final del correo se agrega solo un enlace a la
          tienda.
        </p>
      </fieldset>

      <div className="flex flex-col gap-3">
        <Alerta tono="error" mensajes={generales} />
        {mensaje && <Alerta tono="exito">{mensaje}</Alerta>}
        <div>
          <Boton type="submit" cargando={guardar.isPending}>
            Guardar configuración
          </Boton>
        </div>
      </div>

      <VistaPrevia abierta={vistaPrevia} vista={vista} alCerrar={() => setVistaPrevia(false)} />
      <ConfirmarAccion
        abierto={porGuardar !== null}
        titulo="¿Guardar la configuración de la campaña?"
        textoConfirmar="Sí, guardar configuración"
        cargando={guardar.isPending}
        alConfirmar={() => porGuardar && confirmar(porGuardar.datos)}
        alCancelar={() => setPorGuardar(null)}
      >
        {porGuardar && (
          <ResumenDeCambios
            filas={[
              ["Estado", anteriores.activa ? "Activa" : "Inactiva", porGuardar.valores.activa ? "Activa" : "Inactiva"],
              ["Días sin compras", dias(anteriores.umbralInactividadDias), dias(porGuardar.valores.umbralInactividadDias)],
              ["Seguimiento", dias(anteriores.diasSeguimiento), dias(porGuardar.valores.diasSeguimiento)],
              ["Ejecución", momento(anteriores), momento(porGuardar.valores)],
              [
                "Mensaje a inactivos",
                "Sin cambios",
                plantilla(anteriores.plantillaCorreo, porGuardar.valores.plantillaCorreo),
              ],
              [
                "Mensaje a quienes nunca compraron",
                "Sin cambios",
                plantilla(anteriores.plantillaCorreoSinCompras, porGuardar.valores.plantillaCorreoSinCompras),
              ],
            ]}
          />
        )}
      </ConfirmarAccion>
    </form>
  );
}

/** El correo armado por el servidor, tal como le llega al cliente, con datos de ejemplo. */
function VistaPrevia({
  abierta,
  vista,
  alCerrar,
}: {
  abierta: boolean;
  vista: ReturnType<typeof useVistaPreviaCampana>;
  alCerrar: () => void;
}) {
  return (
    <Dialogo abierto={abierta} titulo="Así le llega el correo" alCerrar={alCerrar}>
      {vista.isPending ? (
        <Cargando texto="Armando el correo…" />
      ) : vista.isError ? (
        <Alerta tono="error" mensajes={comoErrorDeApi(vista.error).mensajes} />
      ) : vista.data ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            <span className="text-ink-soft">Asunto:</span> <strong>{vista.data.asunto}</strong>
          </p>
          <p className="text-sm text-ink-soft">Con datos de ejemplo: la clienta se llama María.</p>
          <iframe
            title="Vista previa del correo"
            srcDoc={vista.data.html}
            sandbox=""
            className="h-96 w-full rounded-lg border border-line"
          />
        </div>
      ) : null}
      <Boton variante="secundario" onClick={alCerrar}>
        Cerrar
      </Boton>
    </Dialogo>
  );
}

function EjecutarAhora({ activa }: { activa: boolean }) {
  const [confirmando, setConfirmando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoEjecucion | null>(null);
  const destinatarios = useDestinatariosCampana(confirmando);
  const ejecutar = useEjecutarCampana();

  return (
    <section
      aria-labelledby="titulo-ejecutar"
      className="flex max-w-3xl flex-col gap-3 rounded-xl border border-line p-5"
    >
      <h2 id="titulo-ejecutar" className="font-serif text-xl">
        Ejecutar ahora
      </h2>
      <p className="text-sm text-ink-soft">
        Corre la campaña en este momento, sin esperar el día programado. A quien ya recibió un correo no se le
        vuelve a escribir hasta que pase la cantidad de días configurada.
      </p>
      {!activa && (
        <p className="text-sm text-amber-text">Activá la campaña y guardá para poder ejecutarla.</p>
      )}
      {ejecutar.isError && <Alerta tono="error" mensajes={comoErrorDeApi(ejecutar.error).mensajes} />}
      {resultado && (
        <Alerta tono={resultado.fallidos.length > 0 ? "error" : "exito"}>{resultado.mensaje}</Alerta>
      )}
      <div>
        <Boton
          disabled={!activa}
          onClick={() => {
            setResultado(null);
            ejecutar.reset();
            setConfirmando(true);
          }}
        >
          Ejecutar ahora
        </Boton>
      </div>

      <Dialogo
        abierto={confirmando}
        titulo="¿Ejecutar la campaña ahora?"
        bloqueado={ejecutar.isPending}
        alCerrar={() => setConfirmando(false)}
      >
        {destinatarios.isPending ? (
          <Cargando texto="Contando destinatarios…" />
        ) : destinatarios.isError ? (
          <Alerta tono="error" mensajes={comoErrorDeApi(destinatarios.error).mensajes} />
        ) : destinatarios.data.total === 0 ? (
          <p>
            Hoy ningún cliente cumple las condiciones: la ejecución quedará registrada sin enviar correos.
          </p>
        ) : (
          <p>
            Se les va a enviar un correo a <strong>{destinatarios.data.total}</strong>{" "}
            {destinatarios.data.total === 1 ? "cliente" : "clientes"}: {destinatarios.data.inactivos} que hace
            tiempo no compran y {destinatarios.data.sinCompras} que nunca compraron. Los correos salen en el
            momento y no se pueden deshacer.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Boton
            cargando={ejecutar.isPending}
            disabled={destinatarios.isPending}
            onClick={() =>
              ejecutar.mutate(undefined, {
                onSuccess: (r) => {
                  setResultado(r);
                  setConfirmando(false);
                },
                onError: () => setConfirmando(false),
              })
            }
          >
            Sí, ejecutar
          </Boton>
          <Boton variante="secundario" disabled={ejecutar.isPending} onClick={() => setConfirmando(false)}>
            Cancelar
          </Boton>
        </div>
      </Dialogo>
    </section>
  );
}

function UltimasEjecuciones({ configuracion }: { configuracion: Configuracion }) {
  return (
    <section aria-labelledby="titulo-ejecuciones" className="flex max-w-3xl flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titulo-ejecuciones" className="font-serif text-xl">
          Últimas ejecuciones
        </h2>
        <Link
          href="/panel/reportes/campana-reactivacion"
          className="text-sm font-semibold text-terracotta-text hover:underline"
        >
          Ver el reporte de efectividad
        </Link>
      </div>
      {configuracion.ultimasEjecuciones.length === 0 ? (
        <p className="rounded-lg bg-paper px-4 py-3 text-sm text-ink-soft">
          La campaña todavía no se ejecutó.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-semibold">Fecha y hora</th>
                <th className="px-4 py-3 text-right font-semibold">Umbral aplicado</th>
                <th className="px-4 py-3 text-right font-semibold">Contactados</th>
                <th className="px-4 py-3 text-right font-semibold">Reactivados</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {configuracion.ultimasEjecuciones.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3">{formatearMomento(e.fechaEjecucion)}</td>
                  <td className="px-4 py-3 text-right">{e.umbralAplicadoDias} días</td>
                  <td className="px-4 py-3 text-right">{e.contactados}</td>
                  <td className="px-4 py-3 text-right">{e.reactivados}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
