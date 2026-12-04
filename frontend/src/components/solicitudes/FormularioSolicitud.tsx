"use client";

import { type FormEvent, useMemo, useState } from "react";
import { CalendarioDeRetiro } from "@/components/compras/CalendarioDeRetiro";
import { SelectorDeHora } from "@/components/compras/SelectorDeHora";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoCasilla, CampoTexto } from "@/components/ui/Campo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import {
  useComprarPedido,
  useEstimacion,
  useHorariosDeSolicitud,
  useOpcionesDeSolicitud,
} from "@/hooks/useSolicitudes";
import { useAlVolverALaPagina } from "@/hooks/useAlVolverALaPagina";
import { useRevisionDeArmado } from "@/hooks/useRevisionDeArmado";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type {
  DatosDeEstimacion,
  DatosDePiso,
  ImagenSubida,
  OpcionesDeSolicitud,
  TipoPedido,
} from "@/types/solicitudes";
import { ConfirmarCompra } from "./ConfirmarCompra";
import { ImagenesDeReferencia } from "./ImagenesDeReferencia";
import { type BorradorDePiso, nuevoPiso, PISO_VACIO, PisoDeTorta } from "./PisoDeTorta";
import { erroresDeLaForma, FormaDeLaTorta } from "./FormaDeLaTorta";
import { ResumenDeSolicitud } from "./ResumenDeSolicitud";
import { SeccionMesaDulce } from "./SeccionMesaDulce";

interface Props {
  /** Desde dónde se entra: una torta (a la que se le puede sumar mesa dulce) o una mesa dulce sola. */
  tipoInicial: "Torta" | "MesaDulce";
  /** A dónde ir para pagar la seña. Por defecto, la dirección del checkout de la billetera virtual. */
  alRedirigir?: (url: string) => void;
}

const irA = (url: string) => window.location.assign(url);

const TITULO_DE_SECCION = "font-serif text-2xl";

/**
 * Formulario para comprar una torta personalizada y/o una mesa dulce: se arma, se confirma la
 * compra y se paga la seña en MercadoPago. El servidor valida y calcula todo.
 */
export function FormularioSolicitud({ tipoInicial, alRedirigir = irA }: Props) {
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
  return <Formulario opciones={opciones.data} tipoInicial={tipoInicial} alRedirigir={alRedirigir} />;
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

function Formulario({
  opciones,
  tipoInicial,
  alRedirigir,
}: {
  opciones: OpcionesDeSolicitud;
  tipoInicial: Props["tipoInicial"];
  alRedirigir: (url: string) => void;
}) {
  const compra = useComprarPedido();

  const conTorta = tipoInicial === "Torta";
  const [conMesa, setConMesa] = useState(tipoInicial === "MesaDulce");
  const tipo: TipoPedido = conTorta ? (conMesa ? "TortaConMesaDulce" : "Torta") : "MesaDulce";

  const [cubierta, setCubierta] = useState("");
  const [pisos, setPisos] = useState<BorradorDePiso[]>([PISO_VACIO]);
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [tematica, setTematica] = useState("");
  const [dedicatoria, setDedicatoria] = useState("");
  const [imagenes, setImagenes] = useState<ImagenSubida[]>([]);
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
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
  const pisosParaRevisar = useMemo(
    () =>
      conTorta
        ? pisos.map(aDatosDePiso).map(({ forma, formaPersonalizada, pesoKg }) => ({ forma, formaPersonalizada, pesoKg }))
        : [],
    [conTorta, pisos],
  );
  // Lo que el servidor ya avisa mientras se arma la torta (antes de comprar).
  const erroresDeArmado = useRevisionDeArmado("solicitudes", pisosParaRevisar);

  const error = compra.error ? comoErrorDeApi(compra.error) : null;
  const errorDe = (campo: string) => error?.errores[campo]?.[0];
  const errorDePiso = (indice: number) => {
    const prefijo = `pisos.${indice}.`;
    return Object.fromEntries(
      Object.entries({ ...erroresDeArmado, ...error?.errores })
        .filter(([campo]) => campo.startsWith(prefijo))
        .map(([campo, mensajes]) => [campo.slice(prefijo.length), mensajes[0]]),
    );
  };
  const errorDeMesaDulce =
    errorDe("items") ??
    Object.entries(error?.errores ?? {}).find(([campo]) => campo.startsWith("items."))?.[1][0];
  const hayErroresDeCampo = Object.keys(error?.errores ?? {}).length > 0;
  const enCurso = compra.isPending || compra.isSuccess;

  function cambiarMesa(valor: boolean) {
    // Cada tipo de pedido pide una anticipación distinta: hay que volver a elegir el día.
    setConMesa(valor);
    setFecha("");
    setHora("");
    compra.reset();
  }

  function cambiarPiso(indice: number, cambios: Partial<BorradorDePiso>) {
    compra.reset();
    setPisos((actuales) =>
      actuales.map((piso, i) => (i === indice ? { ...piso, ...cambios } : piso)),
    );
  }

  const [confirmando, setConfirmando] = useState(false);

  // Si vuelve de MercadoPago con "atrás" sin pagar, el pedido armado queda como estaba, sin el
  // resumen abierto, y puede revisarlo o volver a confirmar.
  useAlVolverALaPagina(() => {
    compra.reset();
    setConfirmando(false);
  });

  function pedirConfirmacion(e: FormEvent) {
    e.preventDefault();
    compra.reset();
    setConfirmando(true);
  }

  function comprar() {
    // La seña que el cliente vio: si el precio cambió mientras tanto, el servidor no cobra y avisa.
    // Solo se llega acá desde el diálogo, que no deja confirmar mientras no haya precio.
    const montoSenaInformado = estimacion!.senaEstimada!;
    compra.mutate(
      {
        ...datosParaEstimar,
        fecha,
        hora,
        tematica: tematica.trim() || undefined,
        dedicatoria: conTorta ? dedicatoria.trim() || undefined : undefined,
        imagenes: imagenes.map((imagen) => imagen.ruta),
        aceptaTerminos: tipo === "MesaDulce" ? aceptaTerminos : undefined,
        montoSenaInformado,
      },
      {
        onSuccess: (cobro) => alRedirigir(cobro.urlPago),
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
                        compra.reset();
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
                compra.reset();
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
                  compra.reset();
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
                compra.reset();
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
                compra.reset();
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
                aclaracion={horarios.data.aclaracion}
                valor={fecha}
                deshabilitado={enCurso}
                error={errorDe("fecha")}
                alElegir={(elegida) => {
                  compra.reset();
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
                  compra.reset();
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
          aviso={opciones.textos.avisoSena}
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
                compra.reset();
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
          Confirmar compra
        </Boton>
      </div>

      <ConfirmarCompra
        abierto={confirmando}
        yendoAPagar={enCurso}
        tipo={tipo}
        opciones={opciones}
        cubierta={cubierta}
        pisos={pisos}
        estimacion={estimacion}
        calculando={calculando}
        fecha={fecha}
        hora={hora}
        alConfirmar={comprar}
        alCerrar={() => setConfirmando(false)}
      />
    </form>
  );
}
