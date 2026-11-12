"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm, type UseFormRegisterReturn, useWatch } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoAreaDeTexto, CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import {
  useConfirmarSolicitud,
  useDetalleDeSolicitud,
  usePresupuesto,
  useRechazarSolicitud,
} from "@/hooks/useGestionSolicitudes";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearMomento, formatearPrecio } from "@/lib/formatos";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type {
  DatosDeEstimacionNegocio,
  DetalleDeSolicitudNegocio,
  MotivoDeRechazo,
  SolicitudConfirmada,
} from "@/types/gestion-solicitudes";

const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 font-semibold";
const ENLACE_PRIMARIO = `${ENLACE} bg-terracotta text-white hover:bg-terracotta-dark`;

const FORMATO_DE_NUMERO = /^\d+([.,]\d+)?$/;

/** Los motivos de rechazo que acepta el servidor: acá solo se muestran sus nombres. */
const MOTIVOS: { valor: MotivoDeRechazo; etiqueta: string }[] = [
  { valor: "FechaNoDisponible", etiqueta: "Fecha no disponible" },
  { valor: "DisenoNoRealizable", etiqueta: "Diseño o ingredientes no realizables" },
  { valor: "DatosInsuficientes", etiqueta: "Datos insuficientes o inconsistentes" },
  { valor: "Otro", etiqueta: "Otro" },
];

type Resultado = { tipo: "confirmada"; datos: SolicitudConfirmada } | { tipo: "rechazada"; correoEnviado: boolean };

export function DetalleDeSolicitudPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <DetalleDeSolicitudNegocio id={id} />;
}

/** Revisar una solicitud: lo que pidió el cliente, la estimación del costo y la respuesta del negocio. */
export function DetalleDeSolicitudNegocio({ id }: { id: string }) {
  const consulta = useDetalleDeSolicitud(id);
  const [resultado, setResultado] = useState<Resultado | null>(null);

  if (resultado) return <ResultadoDeLaRespuesta resultado={resultado} />;
  if (consulta.isPending) return <Cargando texto="Buscando la solicitud…" />;
  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <EstadoError
        mensajes={error.mensajes}
        // Una solicitud que no existe no se arregla reintentando.
        alReintentar={error.status === 404 ? undefined : () => void consulta.refetch()}
      />
    );
  }
  return <Contenido solicitud={consulta.data} alResponder={setResultado} />;
}

function Contenido({
  solicitud,
  alResponder,
}: {
  solicitud: DetalleDeSolicitudNegocio;
  alResponder: (resultado: Resultado) => void;
}) {
  return (
    <section aria-labelledby="titulo-solicitud" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/panel/solicitudes" className="text-sm font-semibold text-terracotta-text underline">
          ← Volver a las solicitudes
        </Link>
        <h1 id="titulo-solicitud" className="font-serif text-3xl">
          Solicitud N° {solicitud.numeroSolicitud}
        </h1>
        <p className="text-ink-soft">
          {solicitud.tipoPedidoEtiqueta} · Enviada el {formatearMomento(solicitud.fechaSolicitud)} hs
        </p>
        {solicitud.motivoNoProcesable && <Alerta tono="info">{solicitud.motivoNoProcesable}</Alerta>}
      </div>

      <Datos solicitud={solicitud} />

      {solicitud.puedeProcesarse && <Respuesta solicitud={solicitud} alResponder={alResponder} />}
    </section>
  );
}

function Datos({ solicitud }: { solicitud: DetalleDeSolicitudNegocio }) {
  return (
    <>
      <dl className="grid gap-4 rounded-xl border border-line bg-paper p-5 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-ink-soft">Cliente</dt>
          <dd className="text-lg font-semibold">{solicitud.cliente}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Contacto</dt>
          <dd>
            {solicitud.contacto.telefono ?? "Sin teléfono"}
            <br />
            {solicitud.contacto.email ?? "Sin correo"}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Retiro pedido para</dt>
          <dd className="text-lg font-semibold">
            {formatearMomento(solicitud.fechaRetiroSolicitada)} hs
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Responder antes del</dt>
          <dd className="text-lg font-semibold">
            {formatearMomento(solicitud.fechaLimiteRespuesta)} hs
          </dd>
        </div>
        {solicitud.cubierta && (
          <div>
            <dt className="text-sm text-ink-soft">Cubierta</dt>
            <dd className="font-semibold">{solicitud.cubierta}</dd>
          </div>
        )}
        {solicitud.tematica && (
          <div>
            <dt className="text-sm text-ink-soft">Temática y decoración</dt>
            <dd>{solicitud.tematica}</dd>
          </div>
        )}
        {solicitud.dedicatoria && (
          <div>
            <dt className="text-sm text-ink-soft">Dedicatoria</dt>
            <dd>{solicitud.dedicatoria}</dd>
          </div>
        )}
      </dl>

      {solicitud.pisos.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Pisos de la torta</caption>
            <thead className="bg-paper text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Piso</th>
                <th scope="col" className="px-4 py-3 font-semibold">Forma y tamaño</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Peso</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Porciones</th>
                <th scope="col" className="px-4 py-3 font-semibold">Sabor y relleno</th>
              </tr>
            </thead>
            <tbody>
              {solicitud.pisos.map((piso) => (
                <tr key={piso.numeroPiso} className="border-t border-line">
                  <td className="px-4 py-3">{piso.numeroPiso}</td>
                  <td className="px-4 py-3">
                    {piso.forma} · {piso.tamano}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">{piso.pesoKg} kg</td>
                  <td className="px-4 py-3 text-right">{piso.porciones}</td>
                  <td className="px-4 py-3">
                    {piso.sabor} · {piso.relleno}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-line-strong bg-paper">
                <th scope="row" colSpan={2} className="px-4 py-3 text-right font-semibold">
                  Total
                </th>
                <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                  {solicitud.pesoTotalKg} kg
                </td>
                <td className="px-4 py-3 text-right font-semibold">{solicitud.porcionesTotales}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {solicitud.items.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Mesa dulce</caption>
            <thead className="bg-paper text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Producto</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Unidades</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Precio unitario</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {solicitud.items.map((item) => (
                <tr key={item.productoId} className="border-t border-line">
                  <td className="px-4 py-3">{item.nombre}</td>
                  <td className="px-4 py-3 text-right">{item.cantidad}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {formatearPrecio(item.precioUnitario)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {formatearPrecio(item.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {solicitud.imagenes.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="font-semibold">Imágenes de referencia</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {solicitud.imagenes.map((imagen, indice) => (
              <li key={imagen.ruta}>
                {/* La dirección es temporal y firmada: no pasa por el optimizador de imágenes. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagen.url}
                  alt={`Imagen de referencia ${indice + 1}`}
                  className="aspect-square w-full rounded-lg border border-line object-cover"
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

interface ValoresDeRespuesta {
  costoDiseno: string;
  descripcionInsumosEspeciales: string;
  montoInsumosEspeciales: string;
  horasManoObra: string;
  notaParaCliente: string;
}

const CAMPOS = [
  "costoDiseno",
  "descripcionInsumosEspeciales",
  "montoInsumosEspeciales",
  "horasManoObra",
  "notaParaCliente",
] as const;

const comoNumero = (texto: string): number | undefined => {
  const limpio = texto.trim().replace(",", ".");
  return FORMATO_DE_NUMERO.test(texto.trim()) ? Number(limpio) : undefined;
};

/** Lo que se manda al servidor: solo lo que se completó, con los números ya convertidos. */
function aDatos(valores: ValoresDeRespuesta): DatosDeEstimacionNegocio {
  const descripcion = valores.descripcionInsumosEspeciales.trim();
  return {
    costoDiseno: comoNumero(valores.costoDiseno),
    montoInsumosEspeciales: comoNumero(valores.montoInsumosEspeciales),
    horasManoObra: comoNumero(valores.horasManoObra),
    ...(descripcion ? { descripcionInsumosEspeciales: descripcion } : {}),
  };
}

/** La estimación del costo (solo tortas), el presupuesto que calcula el servidor y confirmar o rechazar. */
function Respuesta({
  solicitud,
  alResponder,
}: {
  solicitud: DetalleDeSolicitudNegocio;
  alResponder: (resultado: Resultado) => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [rechazando, setRechazando] = useState(false);
  const [generales, setGenerales] = useState<string[]>([]);
  const confirmar = useConfirmarSolicitud(solicitud.id);
  const formulario = useForm<ValoresDeRespuesta>({
    defaultValues: {
      costoDiseno: "",
      descripcionInsumosEspeciales: "",
      montoInsumosEspeciales: "",
      horasManoObra: "",
      notaParaCliente: "",
    },
  });
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = formulario;
  const [costoDiseno = "", descripcion = "", montoInsumos = "", horas = ""] = useWatch({
    control,
    name: ["costoDiseno", "descripcionInsumosEspeciales", "montoInsumosEspeciales", "horasManoObra"],
  });
  // El mismo objeto mientras no cambie nada: así la consulta del presupuesto no se repite sola.
  const datos = useMemo(
    () =>
      aDatos({
        costoDiseno,
        descripcionInsumosEspeciales: descripcion,
        montoInsumosEspeciales: montoInsumos,
        horasManoObra: horas,
        notaParaCliente: "",
      }),
    [costoDiseno, descripcion, montoInsumos, horas],
  );
  const { presupuesto, avisos, calculando } = usePresupuesto(
    solicitud.id,
    datos,
    solicitud.puedeProcesarse,
  );
  const avisosDelServidor = avisos ? comoErrorDeApi(avisos).erroresGenerales : [];

  function confirmarSolicitud() {
    const { notaParaCliente } = formulario.getValues();
    setGenerales([]);
    confirmar.mutate(
      { ...datos, ...(notaParaCliente.trim() ? { notaParaCliente: notaParaCliente.trim() } : {}) },
      {
        onSuccess: (confirmada) => alResponder({ tipo: "confirmada", datos: confirmada }),
        onError: (error) => {
          // Los errores de los campos se ven en el formulario, así que se cierra el diálogo.
          setConfirmando(false);
          setGenerales(aplicarErroresDelServidor(error, setError, CAMPOS));
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={handleSubmit(() => setConfirmando(true))}
      >
        {solicitud.requiereEstimacion && (
          <fieldset className="flex flex-col gap-4 rounded-xl border border-line p-5">
            <legend className="px-2 font-serif text-xl">Estimación de costo</legend>
            <p className="text-sm text-ink-soft">
              Lo que sumás al precio base de la torta. La mano de obra se calcula con el valor de la
              hora vigente ({formatearPrecio(solicitud.valorHora)}).
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoNumerico
                etiqueta="Costo del diseño ($)"
                error={errors.costoDiseno?.message}
                registro={register("costoDiseno", { validate: soloNumero })}
              />
              <CampoNumerico
                etiqueta="Horas de trabajo que lleva esta torta"
                ayuda="Cuántas horas te lleva prepararla. Se multiplican por el valor de la hora."
                requerido
                error={errors.horasManoObra?.message}
                registro={register("horasManoObra", {
                  required: "Indicá las horas de trabajo.",
                  validate: soloNumero,
                })}
              />
              <CampoNumerico
                etiqueta="Insumos especiales ($)"
                error={errors.montoInsumosEspeciales?.message}
                registro={register("montoInsumosEspeciales", { validate: soloNumero })}
              />
              <CampoTexto
                etiqueta="Qué insumos especiales son"
                autoComplete="off"
                maxLength={300}
                error={errors.descripcionInsumosEspeciales?.message}
                {...register("descripcionInsumosEspeciales")}
              />
            </div>
          </fieldset>
        )}

        <Presupuesto
          solicitud={solicitud}
          presupuesto={presupuesto}
          calculando={calculando}
          avisos={avisosDelServidor}
        />

        <CampoAreaDeTexto
          etiqueta="Mensaje para el cliente (opcional)"
          maxLength={500}
          ayuda="Se lo enviamos junto con la confirmación."
          error={errors.notaParaCliente?.message}
          {...register("notaParaCliente")}
        />

        <div className="flex flex-col gap-3">
          <Alerta tono="error" mensajes={generales} />
          <div className="flex flex-wrap gap-3">
            <Boton type="submit" disabled={!presupuesto || calculando}>
              Confirmar solicitud
            </Boton>
            <Boton variante="secundario" onClick={() => setRechazando(true)}>
              Rechazar solicitud
            </Boton>
          </div>
        </div>
      </form>

      <Dialogo
        abierto={confirmando}
        titulo="¿Confirmar la solicitud?"
        alCerrar={() => setConfirmando(false)}
        bloqueado={confirmar.isPending}
      >
        {presupuesto && (
          <p>
            Se crea el pedido por un total de <strong>{formatearPrecio(presupuesto.total)}</strong> y
            se le pide al cliente una seña de <strong>{formatearPrecio(presupuesto.sena)}</strong>.
            Le avisamos por correo.
          </p>
        )}
        <p className="text-sm text-ink-soft">
          Cuando el cliente pague la seña, el pedido entra en producción. La seña no se reintegra.
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" disabled={confirmar.isPending} onClick={() => setConfirmando(false)}>
            Volver
          </Boton>
          <Boton cargando={confirmar.isPending} onClick={confirmarSolicitud}>
            Sí, confirmar
          </Boton>
        </div>
      </Dialogo>

      <Dialogo abierto={rechazando} titulo="Rechazar la solicitud" alCerrar={() => setRechazando(false)}>
        <FormularioDeRechazo
          id={solicitud.id}
          alCancelar={() => setRechazando(false)}
          alRechazar={(correoEnviado) => alResponder({ tipo: "rechazada", correoEnviado })}
        />
      </Dialogo>
    </div>
  );
}

const soloNumero = (texto: string) =>
  texto.trim() === "" || FORMATO_DE_NUMERO.test(texto.trim()) || "Ingresá un número.";

function CampoNumerico({
  etiqueta,
  error,
  requerido,
  ayuda,
  registro,
}: {
  etiqueta: string;
  error?: string;
  requerido?: boolean;
  ayuda?: string;
  registro: UseFormRegisterReturn;
}) {
  return (
    <CampoTexto
      etiqueta={etiqueta}
      ayuda={ayuda}
      inputMode="decimal"
      autoComplete="off"
      required={requerido}
      error={error}
      {...registro}
    />
  );
}

/** El precio completo, calculado por el servidor con la estimación que se está cargando. */
function Presupuesto({
  solicitud,
  presupuesto,
  calculando,
  avisos,
}: {
  solicitud: DetalleDeSolicitudNegocio;
  presupuesto: ReturnType<typeof usePresupuesto>["presupuesto"];
  calculando: boolean;
  avisos: string[];
}) {
  return (
    <section aria-labelledby="titulo-presupuesto" className="flex flex-col gap-3 rounded-xl border border-line bg-paper p-5">
      <h2 id="titulo-presupuesto" className="font-serif text-xl">
        Precio
      </h2>
      <Alerta tono="error" mensajes={avisos} />
      {presupuesto ? (
        <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 text-sm">
          {presupuesto.precioBaseTorta !== null && (
            <Fila etiqueta="Precio base de la torta" valor={presupuesto.precioBaseTorta} />
          )}
          {solicitud.requiereEstimacion && (
            <>
              <Fila etiqueta="Diseño" valor={presupuesto.costoDiseno} />
              <Fila etiqueta="Insumos especiales" valor={presupuesto.montoInsumosEspeciales} />
              <Fila
                etiqueta={`Mano de obra (${presupuesto.horasManoObra} h × ${formatearPrecio(presupuesto.valorHora)})`}
                valor={presupuesto.manoObra}
              />
            </>
          )}
          {presupuesto.subtotalMesaDulce !== null && (
            <Fila etiqueta="Mesa dulce" valor={presupuesto.subtotalMesaDulce} />
          )}
          <Fila etiqueta="Total" valor={presupuesto.total} destacado />
          <Fila etiqueta={`Seña (${presupuesto.porcentajeSena}%)`} valor={presupuesto.sena} />
          <Fila etiqueta="Saldo a pagar al retirar" valor={presupuesto.saldo} />
        </dl>
      ) : (
        avisos.length === 0 && (
          <p className="text-sm text-ink-soft">
            {calculando
              ? "Calculando el precio…"
              : "Completá las horas de trabajo para ver el precio."}
          </p>
        )
      )}
    </section>
  );
}

function Fila({ etiqueta, valor, destacado }: { etiqueta: string; valor: number; destacado?: boolean }) {
  return (
    <>
      <dt className={destacado ? "font-semibold" : "text-ink-soft"}>{etiqueta}</dt>
      <dd className={`text-right whitespace-nowrap ${destacado ? "font-serif text-xl" : "font-semibold"}`}>
        {formatearPrecio(valor)}
      </dd>
    </>
  );
}

interface ValoresDeRechazo {
  motivo: MotivoDeRechazo | "";
  mensaje: string;
}

function FormularioDeRechazo({
  id,
  alCancelar,
  alRechazar,
}: {
  id: string;
  alCancelar: () => void;
  alRechazar: (correoEnviado: boolean) => void;
}) {
  const rechazar = useRechazarSolicitud(id);
  const [generales, setGenerales] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ValoresDeRechazo>({ defaultValues: { motivo: "", mensaje: "" } });

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={handleSubmit((valores) => {
        setGenerales([]);
        rechazar.mutate(
          {
            motivo: valores.motivo as MotivoDeRechazo,
            ...(valores.mensaje.trim() ? { mensaje: valores.mensaje.trim() } : {}),
          },
          {
            onSuccess: (respuesta) => alRechazar(respuesta.correoEnviado),
            onError: (error) =>
              setGenerales(aplicarErroresDelServidor(error, setError, ["motivo", "mensaje"])),
          },
        );
      })}
    >
      <p className="text-sm text-ink-soft">
        El cliente recibe el motivo por correo y la solicitud queda rechazada.
      </p>
      <CampoSeleccion
        etiqueta="Motivo"
        required
        error={errors.motivo?.message}
        {...register("motivo", { required: "Elegí el motivo del rechazo." })}
      >
        <option value="">Elegí un motivo</option>
        {MOTIVOS.map((motivo) => (
          <option key={motivo.valor} value={motivo.valor}>
            {motivo.etiqueta}
          </option>
        ))}
      </CampoSeleccion>
      <CampoAreaDeTexto
        etiqueta="Mensaje para el cliente"
        maxLength={500}
        error={errors.mensaje?.message}
        {...register("mensaje")}
      />
      <Alerta tono="error" mensajes={generales} />
      <div className="flex flex-wrap justify-end gap-3">
        <Boton variante="secundario" disabled={rechazar.isPending} onClick={alCancelar}>
          Volver
        </Boton>
        <Boton type="submit" variante="peligro" cargando={rechazar.isPending}>
          Rechazar solicitud
        </Boton>
      </div>
    </form>
  );
}

function ResultadoDeLaRespuesta({ resultado }: { resultado: Resultado }) {
  const volver = (
    <Link href="/panel/solicitudes" className={ENLACE_PRIMARIO}>
      Volver a las solicitudes
    </Link>
  );

  if (resultado.tipo === "rechazada") {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="font-serif text-3xl">Solicitud rechazada</h1>
        <Alerta tono={resultado.correoEnviado ? "exito" : "info"}>
          {resultado.correoEnviado
            ? "Le avisamos al cliente por correo."
            : "No pudimos enviarle el correo al cliente. Igual ve el rechazo en Mis Pedidos."}
        </Alerta>
        <div>{volver}</div>
      </section>
    );
  }

  const { datos } = resultado;
  return (
    <section className="flex flex-col gap-4">
      <h1 className="font-serif text-3xl">Solicitud confirmada</h1>
      <Alerta tono="exito">Se creó el pedido N° {datos.numeroPedido}.</Alerta>
      {!datos.correoEnviado && (
        <Alerta tono="info">
          No pudimos enviarle el correo al cliente. Igual ve el pedido y la seña a pagar en Mis
          Pedidos.
        </Alerta>
      )}
      <dl className="grid gap-4 rounded-xl border border-line bg-paper p-5 sm:grid-cols-3">
        <div>
          <dt className="text-sm text-ink-soft">Total</dt>
          <dd className="text-lg font-semibold">{formatearPrecio(datos.total)}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Seña a pagar</dt>
          <dd className="text-lg font-semibold">{formatearPrecio(datos.montoSena)}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Plazo para pagarla</dt>
          <dd className="text-lg font-semibold">{formatearMomento(datos.fechaLimiteSena)} hs</dd>
        </div>
      </dl>
      <div>{volver}</div>
    </section>
  );
}
