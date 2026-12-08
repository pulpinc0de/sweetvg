"use client";

import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoAreaDeTexto, CampoCasilla, CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { CampoFechaHora } from "@/components/ui/CampoFechaHora";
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
  SegmentoCampana,
  TipoMensajeCampana,
} from "@/types/campana";

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

interface ValoresRegla {
  segmento: SegmentoCampana;
  etiqueta: string;
  porcentajePrincipal: string;
  porcentajePrueba: string;
}

interface Valores {
  umbralInactividadDias: string;
  diasSeguimiento: string;
  diaEjecucion: string;
  horaEjecucion: string;
  plantillaCorreo: string;
  plantillaCorreoSinCompras: string;
  comprasClienteFrecuente: string;
  diasRecordatorioCupon: string;
  reglas: ValoresRegla[];
  activa: boolean;
}

/** Los campos que pueden traer un error del servidor (los de las reglas van con su posición). */
const CAMPOS = [
  "umbralInactividadDias",
  "diasSeguimiento",
  "diaEjecucion",
  "horaEjecucion",
  "plantillaCorreo",
  "plantillaCorreoSinCompras",
  "comprasClienteFrecuente",
  "diasRecordatorioCupon",
  "activa",
  ...[0, 1, 2].flatMap((i) => [`reglas.${i}.porcentajePrincipal`, `reglas.${i}.porcentajePrueba`]),
] as unknown as (keyof Valores)[];

const valoresDe = (c: Configuracion): Valores => ({
  umbralInactividadDias: String(c.umbralInactividadDias),
  diasSeguimiento: String(c.diasSeguimiento),
  diaEjecucion: String(c.diaEjecucion),
  horaEjecucion: c.horaEjecucion,
  plantillaCorreo: c.plantillaCorreo,
  plantillaCorreoSinCompras: c.plantillaCorreoSinCompras,
  comprasClienteFrecuente: String(c.comprasClienteFrecuente),
  diasRecordatorioCupon: String(c.diasRecordatorioCupon),
  reglas: c.reglas.map((r) => ({
    segmento: r.segmento,
    etiqueta: r.etiqueta,
    porcentajePrincipal: String(r.porcentajePrincipal),
    porcentajePrueba: String(r.porcentajePrueba),
  })),
  activa: c.activa,
});

const ENTERO = /^\d+$/;
/** Un porcentaje con hasta 2 decimales, con punto o coma. */
const PORCENTAJE = /^\d+([.,]\d{1,2})?$/;
const numero = (texto: string) => Number(texto.trim().replace(",", "."));
const porcentaje = (texto: string) => `${texto.trim().replace(".", ",")}%`;

/** Cómo se explica cada grupo en la pantalla. */
const AYUDA_GRUPO: Record<SegmentoCampana, string> = {
  SinCompras: "Se registró y todavía no compró: el cupón vale para toda la vidriera.",
  Ocasional: "Compró menos veces que un cliente frecuente: el cupón vale para su categoría favorita.",
  Frecuente: "Un buen cliente que dejó de venir: el cupón vale para su categoría favorita.",
};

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
          registraron y todavía no hicieron su primera compra. Cada uno recibe un cupón personal, de un solo
          uso, con un descuento según su grupo. Después mide quién volvió, quién usó el cupón y qué porcentaje
          dejó más ganancia.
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
      className={`flex flex-col gap-1 rounded-2xl border p-5 ${
        configuracion.activa ? "border-ok/40 bg-ok-bg text-ok" : "border-border bg-muted text-ink-soft"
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
    control,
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
      comprasClienteFrecuente: Number(valores.comprasClienteFrecuente),
      diasRecordatorioCupon: Number(valores.diasRecordatorioCupon),
      reglas: valores.reglas.map((r) => ({
        segmento: r.segmento,
        porcentajePrincipal: numero(r.porcentajePrincipal),
        porcentajePrueba: numero(r.porcentajePrueba),
      })),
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
  const momento = (v: Valores) => `${DIAS[Number(v.diaEjecucion) - 1]} ${v.horaEjecucion}`;
  const plantilla = (antes: string, despues: string) => (antes === despues ? "Sin cambios" : "Modificado");

  function previsualizar(tipo: TipoMensajeCampana) {
    const plantilla = getValues(tipo === "SinCompras" ? "plantillaCorreoSinCompras" : "plantillaCorreo");
    setVistaPrevia(true);
    vista.mutate({ tipo, plantilla });
  }

  const entero = (texto: string) => ENTERO.test(texto.trim()) || "Escribí una cantidad entera de días.";
  const comoPorcentaje = (texto: string) =>
    PORCENTAJE.test(texto.trim()) || "Escribí un porcentaje, por ejemplo 10 o 12,5.";
  const variables = (lista: string[]) => {
    const nombres = lista.map((v) => `{${v}}`);
    return `Podés usar ${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}.`;
  };
  const cupon = (r: ValoresRegla) =>
    r.porcentajePrincipal.trim() === r.porcentajePrueba.trim()
      ? `${porcentaje(r.porcentajePrincipal)}, sin prueba`
      : `${porcentaje(r.porcentajePrincipal)} (prueba ${porcentaje(r.porcentajePrueba)})`;

  return (
    <form noValidate onSubmit={handleSubmit(alEnviar)} className="flex max-w-3xl flex-col gap-6">
      <fieldset className="flex flex-col gap-4 rounded-2xl border border-border p-5">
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
            ayuda="Si compra dentro de este plazo después del correo, cuenta como reactivado. El cupón vale lo mismo."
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
          <Controller
            control={control}
            name="horaEjecucion"
            rules={{ required: "Elegí una hora." }}
            render={({ field }) => (
              <CampoFechaHora
                etiqueta="Hora de ejecución"
                modo="hora"
                permiteBorrar={false}
                error={errors.horaEjecucion?.message}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-2xl border border-border p-5">
        <legend className="px-2 font-serif text-xl">Cupón de descuento</legend>
        <p className="text-sm text-ink-soft">
          Cada grupo recibe su porcentaje. A la mitad de los clientes de cada grupo se le da el porcentaje
          principal y a la otra mitad el de prueba; el reporte de efectividad compara cuál dejó más ganancia y lo
          recomienda. Para no probar, poné el mismo porcentaje en los dos. El descuento nunca deja un producto por
          debajo de su costo y no se suma al descuento del mostrador.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto
            etiqueta="Cliente frecuente desde (compras)"
            inputMode="numeric"
            ayuda="Con esta cantidad de compras o más, el cliente está en el grupo de frecuentes."
            error={errors.comprasClienteFrecuente?.message}
            {...register("comprasClienteFrecuente", {
              required: "Escribí la cantidad de compras.",
              validate: (texto) => ENTERO.test(texto.trim()) || "Escribí una cantidad entera de compras.",
            })}
          />
          <CampoTexto
            etiqueta="Recordatorio del cupón (días antes de que venza)"
            inputMode="numeric"
            ayuda="Si todavía no lo usó, se le recuerda una sola vez."
            error={errors.diasRecordatorioCupon?.message}
            {...register("diasRecordatorioCupon", { required: "Escribí la cantidad de días.", validate: entero })}
          />
        </div>
        {configuracion.reglas.map((regla, i) => (
          <div key={regla.segmento} className="flex flex-col gap-2 rounded-xl bg-muted p-4">
            <p className="font-semibold">{regla.etiqueta}</p>
            <p className="text-sm text-ink-soft">{AYUDA_GRUPO[regla.segmento]}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoTexto
                etiqueta={`Porcentaje principal (${regla.etiqueta.toLowerCase()})`}
                inputMode="decimal"
                ayuda="De 1 a 50."
                error={errors.reglas?.[i]?.porcentajePrincipal?.message}
                {...register(`reglas.${i}.porcentajePrincipal`, {
                  required: "Escribí el porcentaje.",
                  validate: comoPorcentaje,
                })}
              />
              <CampoTexto
                etiqueta={`Porcentaje de prueba (${regla.etiqueta.toLowerCase()})`}
                inputMode="decimal"
                ayuda="De 1 a 50."
                error={errors.reglas?.[i]?.porcentajePrueba?.message}
                {...register(`reglas.${i}.porcentajePrueba`, {
                  required: "Escribí el porcentaje.",
                  validate: comoPorcentaje,
                })}
              />
            </div>
          </div>
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-2xl border border-border p-5">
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
          Dejá una línea en blanco para separar párrafos. Al final del correo se agregan solos el cupón del
          cliente (código, descuento, para qué vale y hasta cuándo) y un enlace a la tienda.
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
                "Cliente frecuente desde",
                `${anteriores.comprasClienteFrecuente} compras`,
                `${porGuardar.valores.comprasClienteFrecuente.trim()} compras`,
              ],
              [
                "Recordatorio del cupón",
                `${dias(anteriores.diasRecordatorioCupon)} antes`,
                `${dias(porGuardar.valores.diasRecordatorioCupon)} antes`,
              ],
              ...anteriores.reglas.map(
                (r, i): [string, string, string] => [
                  `Cupón: ${r.etiqueta.toLowerCase()}`,
                  cupon(r),
                  cupon(porGuardar.valores.reglas[i]),
                ],
              ),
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
            className="h-96 w-full rounded-xl border border-border"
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
      className="flex max-w-3xl flex-col gap-3 rounded-2xl border border-border p-5"
    >
      <h2 id="titulo-ejecutar" className="font-serif text-xl">
        Ejecutar ahora
      </h2>
      <p className="text-sm text-ink-soft">
        Corre la campaña en este momento, sin esperar el día programado: cada cliente recibe su correo con su
        cupón. A quien ya recibió un correo no se le vuelve a escribir hasta que pase la cantidad de días
        configurada.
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
            Se les va a enviar un correo con su cupón a <strong>{destinatarios.data.total}</strong>{" "}
            {destinatarios.data.total === 1 ? "cliente" : "clientes"}: {destinatarios.data.frecuentes}{" "}
            frecuentes y {destinatarios.data.ocasionales} ocasionales que hace tiempo no compran, y{" "}
            {destinatarios.data.sinCompras} que nunca compraron. Los correos salen en el momento y no se pueden
            deshacer.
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
        <p className="rounded-xl bg-muted px-4 py-3 text-sm text-ink-soft">
          La campaña todavía no se ejecutó.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-semibold">Fecha y hora</th>
                <th className="px-4 py-3 text-right font-semibold">Umbral aplicado</th>
                <th className="px-4 py-3 text-right font-semibold">Contactados</th>
                <th className="px-4 py-3 text-right font-semibold">Reactivados</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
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
