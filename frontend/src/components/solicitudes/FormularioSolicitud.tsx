"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useMemo, useState } from "react";
import { CalendarioDeRetiro } from "@/components/compras/CalendarioDeRetiro";
import { SelectorDeHora } from "@/components/compras/SelectorDeHora";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoCasilla, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import {
  useEnviarSolicitud,
  useEstimacion,
  useHorariosDeSolicitud,
  useOpcionesDeSolicitud,
} from "@/hooks/useSolicitudes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFechaLarga, formatearPrecio } from "@/lib/formatos";
import type {
  BorradorDeReenvio,
  DatosDeEstimacion,
  DatosDePiso,
  ImagenSubida,
  OpcionesDeSolicitud,
  TipoPedido,
} from "@/types/solicitudes";
import { ConfirmarSolicitud } from "./ConfirmarSolicitud";
import { ImagenesDeReferencia } from "./ImagenesDeReferencia";
import { type BorradorDePiso, nuevoPiso, PISO_VACIO, PisoDeTorta } from "./PisoDeTorta";
import { erroresDeLaForma, FormaDeLaTorta } from "./FormaDeLaTorta";
import { ResumenDeSolicitud } from "./ResumenDeSolicitud";
import { SeccionMesaDulce } from "./SeccionMesaDulce";

interface Props {
  /** Desde dónde se entra: una torta (a la que se le puede sumar mesa dulce) o una mesa dulce sola. */
  tipoInicial: "Torta" | "MesaDulce";
  /** Al reenviar una solicitud vencida: sus datos, que se precargan, y cuál era. */
  borrador?: BorradorDeReenvio;
}

const TITULO_DE_SECCION = "font-serif text-2xl";

/** Formulario para pedir una torta personalizada y/o una mesa dulce. El servidor valida y calcula todo. */
export function FormularioSolicitud({ tipoInicial, borrador }: Props) {
  const opciones = useOpcionesDeSolicitud();

  if (opciones.isPending) return <Cargando texto="Cargando las opciones…" />;
  if (opciones.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(opciones.error).mensajes}
        alReintentar={() => void opciones.refetch()}
      />
    );
  }
  return <Formulario opciones={opciones.data} tipoInicial={tipoInicial} borrador={borrador} />;
}

function aDatosDePiso(piso: BorradorDePiso): DatosDePiso {
  const peso = piso.pesoKg.trim().replace(",", ".");
  return {
    forma: piso.forma,
    ...(piso.forma === "Otra" ? { formaPersonalizada: piso.formaPersonalizada } : {}),
    // Un texto que no es un número viaja vacío: el servidor es quien avisa qué corregir.
    pesoKg: peso === "" || Number.isNaN(Number(peso)) ? null : Number(peso),
    sabor: piso.sabor,
    ...(piso.sabor === "Otro" ? { saborPersonalizado: piso.saborPersonalizado } : {}),
    relleno: piso.relleno,
    ...(piso.relleno === "Otro" ? { rellenoPersonalizado: piso.rellenoPersonalizado } : {}),
  };
}

/** Los datos de un piso del borrador, en la forma en que el formulario los edita (el peso, como texto). */
function aBorradorDePiso(piso: BorradorDeReenvio["pisos"][number]): BorradorDePiso {
  return { ...piso, pesoKg: piso.pesoKg === null ? "" : String(piso.pesoKg) };
}

function Formulario({
  opciones,
  tipoInicial,
  borrador,
}: {
  opciones: OpcionesDeSolicitud;
  tipoInicial: Props["tipoInicial"];
  borrador?: BorradorDeReenvio;
}) {
  const router = useRouter();
  const enviar = useEnviarSolicitud(borrador?.solicitudOriginalId);

  const conTorta = tipoInicial === "Torta";
  const [conMesa, setConMesa] = useState(
    tipoInicial === "MesaDulce" || borrador?.tipoPedido === "TortaConMesaDulce",
  );
  const tipo: TipoPedido = conTorta ? (conMesa ? "TortaConMesaDulce" : "Torta") : "MesaDulce";

  const [cubierta, setCubierta] = useState(borrador?.cubierta ?? "");
  const [pisos, setPisos] = useState<BorradorDePiso[]>(() =>
    borrador && borrador.pisos.length > 0 ? borrador.pisos.map(aBorradorDePiso) : [PISO_VACIO],
  );
  const [cantidades, setCantidades] = useState<Record<string, number>>(() =>
    Object.fromEntries((borrador?.items ?? []).map((item) => [item.productoId, item.cantidad])),
  );
  const [tematica, setTematica] = useState(borrador?.tematica ?? "");
  const [dedicatoria, setDedicatoria] = useState(borrador?.dedicatoria ?? "");
  const [imagenes, setImagenes] = useState<ImagenSubida[]>(borrador?.imagenes ?? []);
  const [fecha, setFecha] = useState(borrador?.fecha ?? "");
  const [hora, setHora] = useState(borrador?.hora ?? "");
  const [aceptaTerminos, setAceptaTerminos] = useState(false);

  const horarios = useHorariosDeSolicitud(tipo);

  const items = useMemo(
    () =>
      Object.entries(cantidades)
        .filter(([, cantidad]) => cantidad > 0)
        .map(([productoId, cantidad]) => ({ productoId, cantidad })),
    [cantidades],
  );

  const datosParaEstimar = useMemo<DatosDeEstimacion>(
    () => ({
      tipoPedido: tipo,
      ...(conTorta ? { cubierta: cubierta || undefined, pisos: pisos.map(aDatosDePiso) } : {}),
      ...(tipo !== "Torta" ? { items } : {}),
    }),
    [tipo, conTorta, cubierta, pisos, items],
  );
  const { estimacion, calculando } = useEstimacion(datosParaEstimar);

  const error = enviar.error ? comoErrorDeApi(enviar.error) : null;
  const errorDe = (campo: string) => error?.errores[campo]?.[0];
  const errorDePiso = (indice: number) => {
    const prefijo = `pisos.${indice}.`;
    return Object.fromEntries(
      Object.entries(error?.errores ?? {})
        .filter(([campo]) => campo.startsWith(prefijo))
        .map(([campo, mensajes]) => [campo.slice(prefijo.length), mensajes[0]]),
    );
  };
  const errorDeMesaDulce =
    errorDe("items") ??
    Object.entries(error?.errores ?? {}).find(([campo]) => campo.startsWith("items."))?.[1][0];
  const hayErroresDeCampo = Object.keys(error?.errores ?? {}).length > 0;
  const enCurso = enviar.isPending || enviar.isSuccess;

  function cambiarMesa(valor: boolean) {
    // Cada tipo de pedido pide una anticipación distinta: hay que volver a elegir el día.
    setConMesa(valor);
    setFecha("");
    setHora("");
    enviar.reset();
  }

  function cambiarPiso(indice: number, cambios: Partial<BorradorDePiso>) {
    enviar.reset();
    setPisos((actuales) =>
      actuales.map((piso, i) => (i === indice ? { ...piso, ...cambios } : piso)),
    );
  }

  const [confirmando, setConfirmando] = useState(false);

  function pedirConfirmacion(e: FormEvent) {
    e.preventDefault();
    enviar.reset();
    setConfirmando(true);
  }

  function enviarSolicitud() {
    enviar.mutate(
      {
        ...datosParaEstimar,
        fecha,
        hora,
        tematica: tematica.trim() || undefined,
        dedicatoria: conTorta ? dedicatoria.trim() || undefined : undefined,
        imagenes: imagenes.map((imagen) => imagen.ruta),
        aceptaTerminos: tipo === "MesaDulce" ? aceptaTerminos : undefined,
      },
      {
        onSuccess: (solicitud) => router.push(`/solicitud/${solicitud.id}`),
        // Si el servidor la rechaza, se cierra el resumen para ver cada error junto a su campo.
        onError: () => setConfirmando(false),
      },
    );
  }

  const cubiertaElegida = opciones.cubiertas.find((c) => c.valor === cubierta);
  const dias = horarios.data?.dias ?? [];
  const diaElegido = dias.find((dia) => dia.fecha === fecha);

  return (
    <form
      onSubmit={pedirConfirmacion}
      noValidate
      className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start"
    >
      <div className="flex flex-col gap-10">
        {borrador && (
          <div className="flex flex-col gap-3">
            <Alerta tono="info">
              Cargamos los mismos datos de tu solicitud anterior. Revisalos, cambiá lo que quieras y
              enviala de nuevo.
            </Alerta>
            <Alerta tono="info" mensajes={borrador.avisos} />
          </div>
        )}
        {conTorta && (
          <section aria-labelledby="titulo-cubierta" className="flex flex-col gap-3">
            <h2 id="titulo-cubierta" className={TITULO_DE_SECCION}>
              Cubierta
            </h2>
            <div
              role="radiogroup"
              aria-labelledby="titulo-cubierta"
              className="grid gap-3 sm:grid-cols-2"
            >
              {opciones.cubiertas.map((opcion) => (
                <label
                  key={opcion.valor}
                  className={`flex cursor-pointer flex-col gap-0.5 rounded-xl border p-4 ${
                    cubierta === opcion.valor
                      ? "border-terracotta bg-paper"
                      : "border-line-strong bg-white"
                  }`}
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <input
                      type="radio"
                      name="cubierta"
                      value={opcion.valor}
                      checked={cubierta === opcion.valor}
                      disabled={enCurso}
                      className="size-5 accent-terracotta"
                      onChange={() => {
                        enviar.reset();
                        setCubierta(opcion.valor);
                      }}
                    />
                    {opcion.etiqueta}
                  </span>
                  {opcion.precioPorKilo !== null && (
                    <span className="pl-7 text-sm text-ink-soft">
                      {formatearPrecio(opcion.precioPorKilo)} el kilo
                    </span>
                  )}
                </label>
              ))}
            </div>
            {errorDe("cubierta") && (
              <p role="alert" className="text-sm font-medium text-error">
                {errorDe("cubierta")}
              </p>
            )}
          </section>
        )}

        {conTorta && (
          <section aria-labelledby="titulo-pisos" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="titulo-pisos" className={TITULO_DE_SECCION}>
                Pisos de la torta
              </h2>
              <p className="text-sm text-ink-soft">
                Hasta {opciones.reglas.maximoPisos} pisos, de al menos{" "}
                {opciones.reglas.pesoMinimoPorPisoKg} kg cada uno.
              </p>
              <p className="text-sm text-ink-soft">
                Cada piso lleva su propio sabor de bizcochuelo y su propio relleno. El piso 1 es la
                base y los demás van encima, de abajo hacia arriba.
              </p>
            </div>
            <FormaDeLaTorta
              formas={opciones.formas}
              valor={pisos[0]}
              errores={erroresDeLaForma(error?.errores)}
              deshabilitado={enCurso}
              alCambiar={(cambios) => {
                enviar.reset();
                setPisos((actuales) => actuales.map((piso) => ({ ...piso, ...cambios })));
              }}
            />
            {pisos.map((piso, indice) => (
              <PisoDeTorta
                key={indice}
                numero={indice + 1}
                totalPisos={pisos.length}
                piso={piso}
                pesos={opciones.pesosPorPiso}
                sabores={opciones.sabores}
                rellenos={opciones.rellenos}
                porciones={estimacion?.pisos[indice]?.porciones}
                errores={errorDePiso(indice)}
                puedeQuitar={pisos.length > 1}
                deshabilitado={enCurso}
                alCambiar={(cambios) => cambiarPiso(indice, cambios)}
                alQuitar={() => setPisos((actuales) => actuales.filter((_, i) => i !== indice))}
              />
            ))}
            {errorDe("pisos") && (
              <p role="alert" className="text-sm font-medium text-error">
                {errorDe("pisos")}
              </p>
            )}
            <div>
              <Boton
                variante="secundario"
                disabled={enCurso || pisos.length >= opciones.reglas.maximoPisos}
                onClick={() => {
                  enviar.reset();
                  setPisos((actuales) => [...actuales, nuevoPiso(actuales)]);
                }}
              >
                Agregar un piso
              </Boton>
            </div>
          </section>
        )}

        <section aria-labelledby="titulo-mesa" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="titulo-mesa" className={TITULO_DE_SECCION}>
              Mesa dulce
            </h2>
            <p className="text-sm text-ink-soft">
              Se pide de a {opciones.reglas.multiploMesaDulce} unidades por producto (mínimo{" "}
              {opciones.reglas.cantidadMinimaMesaDulce}).
            </p>
          </div>
          {conTorta && (
            <CampoCasilla
              etiqueta="Quiero agregar una mesa dulce a mi pedido"
              checked={conMesa}
              disabled={enCurso}
              onChange={(e) => cambiarMesa(e.target.checked)}
            />
          )}
          {conMesa && (
            <SeccionMesaDulce
              productos={opciones.mesaDulce}
              cantidades={cantidades}
              multiplo={opciones.reglas.multiploMesaDulce}
              deshabilitado={enCurso}
              error={errorDeMesaDulce}
              alCambiar={(productoId, cantidad) => {
                enviar.reset();
                setCantidades((actuales) => ({
                  ...actuales,
                  [productoId]: cantidad,
                }));
              }}
            />
          )}
        </section>

        <section aria-labelledby="titulo-detalles" className="flex flex-col gap-4">
          <h2 id="titulo-detalles" className={TITULO_DE_SECCION}>
            Detalles
          </h2>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">
              {conTorta ? "Temática y decoración" : "Temática"}
            </span>
            <textarea
              rows={3}
              maxLength={1000}
              value={tematica}
              disabled={enCurso}
              onChange={(e) => setTematica(e.target.value)}
              className={`w-full rounded-lg border bg-white px-3 py-2 ${errorDe("tematica") ? "border-error" : "border-line-strong"}`}
            />
            {errorDe("tematica") && (
              <span role="alert" className="text-sm font-medium text-error">
                {errorDe("tematica")}
              </span>
            )}
          </label>
          {conTorta && (
            <CampoTexto
              etiqueta="Dedicatoria"
              value={dedicatoria}
              maxLength={150}
              disabled={enCurso}
              error={errorDe("dedicatoria")}
              onChange={(e) => setDedicatoria(e.target.value)}
            />
          )}
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Imágenes de referencia (opcional)</span>
            <ImagenesDeReferencia
              imagenes={imagenes}
              maximo={opciones.reglas.maximoImagenes}
              deshabilitado={enCurso}
              error={errorDe("imagenes")}
              alCambiar={(nuevas) => {
                enviar.reset();
                setImagenes(nuevas);
              }}
            />
          </div>
        </section>

        <section aria-labelledby="titulo-retiro-solicitud" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="titulo-retiro-solicitud" className={TITULO_DE_SECCION}>
              Fecha y hora de retiro
            </h2>
            <p className="text-sm text-ink-soft">
              Todo se retira en el local: no hacemos envíos.
              {horarios.data && horarios.data.fechaMinima && (
                <>
                  {" "}
                  Por el tipo de pedido, se necesita una anticipación mínima de{" "}
                  {horarios.data.anticipacionDias} días: podés elegir desde el{" "}
                  {formatearFechaLarga(horarios.data.fechaMinima)}
                  {horarios.data.fechaMaxima && (
                    <>
                      {" "}
                      hasta el {formatearFechaLarga(horarios.data.fechaMaxima)} (se encarga con hasta{" "}
                      {horarios.data.anticipacionMaximaDias} días de anticipación)
                    </>
                  )}
                  .
                </>
              )}
            </p>
          </div>
          {horarios.isPending ? (
            <Cargando texto="Cargando las fechas disponibles…" />
          ) : horarios.isError ? (
            <EstadoError
              mensajes={comoErrorDeApi(horarios.error).mensajes}
              alReintentar={() => void horarios.refetch()}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
              <CalendarioDeRetiro
                etiqueta="Día de retiro"
                dias={dias}
                hoy={horarios.data.hoy}
                valor={fecha}
                deshabilitado={enCurso}
                error={errorDe("fecha")}
                alElegir={(elegida) => {
                  enviar.reset();
                  setFecha(elegida);
                  setHora("");
                }}
              />
              <SelectorDeHora
                etiqueta="Hora de retiro"
                horas={diaElegido?.horas ?? []}
                horasPasadas={diaElegido?.horasPasadas ?? []}
                valor={hora}
                sinDia={fecha === ""}
                deshabilitado={enCurso}
                error={errorDe("hora")}
                alElegir={(elegida) => {
                  enviar.reset();
                  setHora(elegida);
                }}
              />
            </div>
          )}
        </section>
      </div>

      <div className="flex flex-col gap-4 lg:sticky lg:top-4">
        <ResumenDeSolicitud
          estimacion={estimacion}
          calculando={calculando}
          conTorta={conTorta}
          cubiertaEtiqueta={cubiertaElegida?.etiqueta}
          aviso={conTorta ? opciones.textos.avisoTorta : opciones.textos.avisoMesaDulce}
        />

        {tipo === "MesaDulce" && (
          <section
            aria-labelledby="titulo-terminos"
            className="flex flex-col gap-3 rounded-xl border border-line p-4"
          >
            <h2 id="titulo-terminos" className="font-semibold">
              Términos y condiciones
            </h2>
            <p className="text-sm">Al confirmar este pedido:</p>
            <ol className="list-decimal pl-5 text-sm text-ink-soft">
              {opciones.textos.terminosMesaDulce.map((termino) => (
                <li key={termino}>{termino}</li>
              ))}
            </ol>
            <CampoCasilla
              etiqueta="Leí y acepto los términos y condiciones"
              checked={aceptaTerminos}
              disabled={enCurso}
              error={errorDe("aceptaTerminos")}
              onChange={(e) => {
                enviar.reset();
                setAceptaTerminos(e.target.checked);
              }}
            />
          </section>
        )}

        {hayErroresDeCampo && <Alerta tono="error" mensajes={["Revisá los campos marcados."]} />}
        <Alerta tono="error" mensajes={error?.erroresGenerales ?? []} />
        <Boton
          type="submit"
          anchoCompleto
          cargando={enCurso}
          disabled={fecha === "" || hora === ""}
        >
          {enviar.isSuccess ? "Enviada" : "Enviar solicitud"}
        </Boton>
      </div>

      <ConfirmarSolicitud
        abierto={confirmando}
        enviando={enviar.isPending}
        enviada={enviar.isSuccess}
        tipo={tipo}
        opciones={opciones}
        cubierta={cubierta}
        pisos={pisos}
        estimacion={estimacion}
        fecha={fecha}
        hora={hora}
        alConfirmar={enviarSolicitud}
        alCerrar={() => setConfirmando(false)}
      />
    </form>
  );
}
