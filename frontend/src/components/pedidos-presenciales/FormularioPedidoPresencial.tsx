"use client";

import { type FormEvent, useMemo, useState } from "react";
import { CalendarioDeRetiro } from "@/components/compras/CalendarioDeRetiro";
import { SelectorDeHora } from "@/components/compras/SelectorDeHora";
import { type BorradorDePiso, nuevoPiso, PISO_VACIO, PisoDeTorta } from "@/components/solicitudes/PisoDeTorta";
import { erroresDeLaForma, FormaDeLaTorta } from "@/components/solicitudes/FormaDeLaTorta";
import { SeccionMesaDulce } from "@/components/solicitudes/SeccionMesaDulce";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoAreaDeTexto, CampoTexto } from "@/components/ui/Campo";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import {
  useCapacidad,
  useHorariosPresenciales,
  usePresupuestoPresencial,
  useRegistrarPedidoPresencial,
} from "@/hooks/usePedidosPresenciales";
import { useRevisionDeArmado } from "@/hooks/useRevisionDeArmado";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type { ClienteResumen } from "@/types/clientes";
import type {
  DatosDePresupuesto,
  OpcionesPedidoPresencial,
  PedidoPresencialRegistrado,
  PresupuestoPresencial,
} from "@/types/pedidos-presenciales";
import type { DatosDePiso, TipoPedido } from "@/types/solicitudes";
import { aDatosDeCobro, aNumero, type BorradorDeCobro, COBRO_VACIO, CamposDeCobro } from "./CamposDeCobro";

const TITULO_DE_SECCION = "font-serif text-2xl";

interface Props {
  cliente: ClienteResumen;
  opciones: OpcionesPedidoPresencial;
  alRegistrar: (registro: PedidoPresencialRegistrado) => void;
}

function aDatosDePiso(piso: BorradorDePiso): DatosDePiso {
  return {
    forma: piso.forma,
    ...(piso.forma === "Otra" ? { formaPersonalizada: piso.formaPersonalizada } : {}),
    pesoKg: aNumero(piso.pesoKg) ?? null,
    sabor: piso.sabor,
    ...(piso.sabor === "Otro" ? { saborPersonalizado: piso.saborPersonalizado } : {}),
    relleno: piso.relleno,
    ...(piso.relleno === "Otro" ? { rellenoPersonalizado: piso.rellenoPersonalizado } : {}),
  };
}

/**
 * Registrar Pedido Personalizado Presencial. Se arma con las mismas reglas que la solicitud online;
 * el servidor valida y calcula todo, y el pedido se guarda solo junto con el cobro de la seña.
 */
export function FormularioPedidoPresencial({ cliente, opciones, alRegistrar }: Props) {
  const registrar = useRegistrarPedidoPresencial();
  const [tipo, setTipo] = useState<TipoPedido>("Torta");
  const conTorta = tipo !== "MesaDulce";
  const conMesa = tipo !== "Torta";

  const [cubierta, setCubierta] = useState("");
  const [pisos, setPisos] = useState<BorradorDePiso[]>([PISO_VACIO]);
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [costoDiseno, setCostoDiseno] = useState("");
  const [descripcionInsumos, setDescripcionInsumos] = useState("");
  const [montoInsumos, setMontoInsumos] = useState("");
  const [horas, setHoras] = useState("");
  const [tematica, setTematica] = useState("");
  const [dedicatoria, setDedicatoria] = useState("");
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [cobro, setCobro] = useState<BorradorDeCobro>(COBRO_VACIO);
  const [confirmando, setConfirmando] = useState(false);

  const horarios = useHorariosPresenciales(tipo);
  const capacidad = useCapacidad(fecha);

  const items = useMemo(
    () =>
      Object.entries(cantidades)
        .filter(([, cantidad]) => cantidad > 0)
        .map(([productoId, cantidad]) => ({ productoId, cantidad })),
    [cantidades],
  );
  const datosParaPresupuesto = useMemo<DatosDePresupuesto>(
    () => ({
      tipoPedido: tipo,
      ...(conTorta
        ? {
            cubierta: cubierta || undefined,
            pisos: pisos.map(aDatosDePiso),
            costoDiseno: aNumero(costoDiseno),
            descripcionInsumosEspeciales: descripcionInsumos.trim() || undefined,
            montoInsumosEspeciales: aNumero(montoInsumos),
            horasManoObra: aNumero(horas),
          }
        : {}),
      ...(conMesa ? { items } : {}),
    }),
    [tipo, conTorta, conMesa, cubierta, pisos, costoDiseno, descripcionInsumos, montoInsumos, horas, items],
  );
  const { presupuesto, calculando, error: errorDelPresupuesto } =
    usePresupuestoPresencial(datosParaPresupuesto);
  const pisosParaRevisar = useMemo(
    () =>
      conTorta
        ? pisos.map(aDatosDePiso).map(({ forma, formaPersonalizada, pesoKg }) => ({ forma, formaPersonalizada, pesoKg }))
        : [],
    [conTorta, pisos],
  );
  // Lo que el servidor ya avisa mientras se arma la torta (antes de registrar).
  const erroresDeArmado = useRevisionDeArmado("pedidos-presenciales", pisosParaRevisar);

  const error = registrar.error ? comoErrorDeApi(registrar.error) : null;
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
  // Un presupuesto incompleto no es un error para mostrar; uno que no se puede calcular (por ejemplo,
  // falta el valor de la hora) sí.
  const problemaDelPresupuesto = errorDelPresupuesto ? comoErrorDeApi(errorDelPresupuesto) : null;
  const avisoDelPresupuesto =
    problemaDelPresupuesto && problemaDelPresupuesto.status !== 400 && problemaDelPresupuesto.status !== 422
      ? problemaDelPresupuesto.mensajes
      : [];
  const enCurso = registrar.isPending;

  function cambiar<T>(asignar: (valor: T) => void) {
    return (valor: T) => {
      registrar.reset();
      asignar(valor);
    };
  }

  function cambiarTipo(nuevo: TipoPedido) {
    // Cada tipo de pedido pide una anticipación distinta: hay que volver a elegir el día.
    registrar.reset();
    setTipo(nuevo);
    setFecha("");
    setHora("");
  }

  function pedirConfirmacion(e: FormEvent) {
    e.preventDefault();
    registrar.reset();
    setConfirmando(true);
  }

  function guardar(presupuestoVisto: PresupuestoPresencial) {
    registrar.mutate(
      {
        ...datosParaPresupuesto,
        clienteId: cliente.id,
        fecha,
        hora,
        tematica: tematica.trim() || undefined,
        dedicatoria: conTorta ? dedicatoria.trim() || undefined : undefined,
        montoSenaInformado: presupuestoVisto.sena,
        cobro: aDatosDeCobro(cobro),
      },
      {
        onSuccess: (registro) => alRegistrar(registro),
        onSettled: () => setConfirmando(false),
      },
    );
  }

  const dias = horarios.data?.dias ?? [];
  const diaElegido = dias.find((dia) => dia.fecha === fecha);
  const listoParaCobrar = presupuesto !== undefined && fecha !== "" && hora !== "" && cobro.medioPago !== "";

  return (
    <form onSubmit={pedirConfirmacion} noValidate className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
      <div className="flex flex-col gap-10">
        <section aria-labelledby="titulo-tipo" className="flex flex-col gap-3">
          <h2 id="titulo-tipo" className={TITULO_DE_SECCION}>
            Tipo de pedido
          </h2>
          <div role="radiogroup" aria-labelledby="titulo-tipo" className="grid gap-3 sm:grid-cols-3">
            {opciones.tipos.map((opcion) => (
              <label
                key={opcion.valor}
                className={`flex cursor-pointer flex-col gap-0.5 rounded-xl border p-4 ${
                  tipo === opcion.valor ? "border-terracotta bg-paper" : "border-line-strong bg-white"
                }`}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <input
                    type="radio"
                    name="tipoPedido"
                    value={opcion.valor}
                    checked={tipo === opcion.valor}
                    disabled={enCurso}
                    className="size-5 accent-terracotta"
                    onChange={() => cambiarTipo(opcion.valor as TipoPedido)}
                  />
                  {opcion.etiqueta}
                </span>
                <span className="pl-7 text-sm text-ink-soft">
                  Anticipación mínima: {opcion.anticipacionDias} días
                </span>
              </label>
            ))}
          </div>
        </section>

        {conTorta && (
          <section aria-labelledby="titulo-cubierta" className="flex flex-col gap-3">
            <h2 id="titulo-cubierta" className={TITULO_DE_SECCION}>
              Cubierta
            </h2>
            <div role="radiogroup" aria-labelledby="titulo-cubierta" className="grid gap-3 sm:grid-cols-2">
              {opciones.cubiertas.map((opcion) => (
                <label
                  key={opcion.valor}
                  className={`flex cursor-pointer flex-col gap-0.5 rounded-xl border p-4 ${
                    cubierta === opcion.valor ? "border-terracotta bg-paper" : "border-line-strong bg-white"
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
                      onChange={() => cambiar(setCubierta)(opcion.valor)}
                    />
                    {opcion.etiqueta}
                  </span>
                  {opcion.precioPorKilo !== null && (
                    <span className="pl-7 text-sm text-ink-soft">{formatearPrecio(opcion.precioPorKilo)} el kilo</span>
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
                Hasta {opciones.reglas.maximoPisos} pisos, de al menos {opciones.reglas.pesoMinimoPorPisoKg} kg cada uno.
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
              alCambiar={(cambios) => cambiar(setPisos)(pisos.map((piso) => ({ ...piso, ...cambios })))}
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
                porciones={presupuesto?.pisos[indice]?.porciones}
                errores={errorDePiso(indice)}
                puedeQuitar={pisos.length > 1}
                deshabilitado={enCurso}
                alCambiar={(cambios) =>
                  cambiar(setPisos)(pisos.map((p, i) => (i === indice ? { ...p, ...cambios } : p)))
                }
                alQuitar={() => cambiar(setPisos)(pisos.filter((_, i) => i !== indice))}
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
                onClick={() => cambiar(setPisos)([...pisos, nuevoPiso(pisos)])}
              >
                Agregar un piso
              </Boton>
            </div>
          </section>
        )}

        {conMesa && (
          <section aria-labelledby="titulo-mesa" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="titulo-mesa" className={TITULO_DE_SECCION}>
                Mesa dulce
              </h2>
              <p className="text-sm text-ink-soft">
                De a {opciones.reglas.multiploMesaDulce} unidades por producto (mínimo{" "}
                {opciones.reglas.cantidadMinimaMesaDulce}).
              </p>
            </div>
            <SeccionMesaDulce
              productos={opciones.mesaDulce}
              cantidades={cantidades}
              multiplo={opciones.reglas.multiploMesaDulce}
              deshabilitado={enCurso}
              error={errorDeMesaDulce}
              alCambiar={(productoId, cantidad) => cambiar(setCantidades)({ ...cantidades, [productoId]: cantidad })}
            />
          </section>
        )}

        {conTorta && (
          <section aria-labelledby="titulo-estimacion" className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="titulo-estimacion" className={TITULO_DE_SECCION}>
                Estimación del costo de la torta
              </h2>
              <p className="text-sm text-ink-soft">
                Se suma al precio por kilo de la cubierta. La hora de trabajo vale{" "}
                {formatearPrecio(opciones.valorHora)}.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoTexto
                etiqueta="Costo del diseño (opcional)"
                inputMode="decimal"
                value={costoDiseno}
                disabled={enCurso}
                error={errorDe("costoDiseno")}
                onChange={(e) => cambiar(setCostoDiseno)(e.target.value)}
              />
              <CampoTexto
                etiqueta="Horas de trabajo que lleva esta torta"
                inputMode="decimal"
                required
                value={horas}
                disabled={enCurso}
                error={errorDe("horasManoObra")}
                onChange={(e) => cambiar(setHoras)(e.target.value)}
              />
              <CampoTexto
                etiqueta="Insumos especiales: monto (opcional)"
                inputMode="decimal"
                value={montoInsumos}
                disabled={enCurso}
                error={errorDe("montoInsumosEspeciales")}
                onChange={(e) => cambiar(setMontoInsumos)(e.target.value)}
              />
              <CampoTexto
                etiqueta="Insumos especiales: cuáles"
                maxLength={300}
                ayuda="Obligatorio si cobrás insumos especiales."
                value={descripcionInsumos}
                disabled={enCurso}
                error={errorDe("descripcionInsumosEspeciales")}
                onChange={(e) => cambiar(setDescripcionInsumos)(e.target.value)}
              />
            </div>
          </section>
        )}

        <section aria-labelledby="titulo-detalles" className="flex flex-col gap-4">
          <h2 id="titulo-detalles" className={TITULO_DE_SECCION}>
            Detalles
          </h2>
          <CampoAreaDeTexto
            etiqueta={conTorta ? "Temática y decoración" : "Temática"}
            maxLength={1000}
            value={tematica}
            disabled={enCurso}
            error={errorDe("tematica")}
            onChange={(e) => cambiar(setTematica)(e.target.value)}
          />
          {conTorta && (
            <CampoTexto
              etiqueta="Dedicatoria"
              maxLength={150}
              value={dedicatoria}
              disabled={enCurso}
              error={errorDe("dedicatoria")}
              onChange={(e) => cambiar(setDedicatoria)(e.target.value)}
            />
          )}
        </section>

        <section aria-labelledby="titulo-retiro" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="titulo-retiro" className={TITULO_DE_SECCION}>
              Fecha y hora de retiro
            </h2>
          </div>
          {horarios.isPending ? (
            <Cargando texto="Cargando las fechas disponibles…" />
          ) : horarios.isError ? (
            <EstadoError mensajes={comoErrorDeApi(horarios.error).mensajes} alReintentar={() => void horarios.refetch()} />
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
                  registrar.reset();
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
                alElegir={cambiar(setHora)}
              />
            </div>
          )}
          {capacidad.data?.alerta && capacidad.data.mensaje && <Alerta tono="info">{capacidad.data.mensaje}</Alerta>}
        </section>
      </div>

      <div className="flex flex-col gap-4 lg:sticky lg:top-4">
        <ResumenPresencial presupuesto={presupuesto} calculando={calculando} conTorta={conTorta} />
        <Alerta tono="error" mensajes={avisoDelPresupuesto} />

        <section aria-labelledby="titulo-cobro" className="flex flex-col gap-3 rounded-xl border border-line p-5">
          <h2 id="titulo-cobro" className="font-serif text-2xl">
            Cobro de la seña
          </h2>
          <Alerta tono="info">
            Avisale al cliente que la seña no se reintegra si después cancela el pedido. El pedido se guarda solo si
            paga la seña ahora.
          </Alerta>
          <CamposDeCobro
            valor={cobro}
            deshabilitado={enCurso}
            errores={{
              medioPago: errorDe("cobro.medioPago") ?? errorDe("cobro"),
              montoRecibido: errorDe("cobro.montoRecibido"),
              comprobante: errorDe("cobro.comprobante"),
            }}
            alCambiar={(cambios) => cambiar(setCobro)({ ...cobro, ...cambios })}
          />
        </section>

        {hayErroresDeCampo && <Alerta tono="error" mensajes={["Revisá los campos marcados."]} />}
        <Alerta tono="error" mensajes={error?.erroresGenerales ?? []} />
        <Boton type="submit" anchoCompleto cargando={enCurso} disabled={!listoParaCobrar || calculando}>
          Cobrar la seña y guardar el pedido
        </Boton>
      </div>

      {presupuesto && (
        <Dialogo
          abierto={confirmando}
          titulo="¿Confirmar pedido?"
          alCerrar={() => setConfirmando(false)}
          bloqueado={enCurso}
        >
          <p>
            Se guarda el pedido de {cliente.nombre} {cliente.apellido} por {formatearPrecio(presupuesto.total)}, con una
            seña de <strong>{formatearPrecio(presupuesto.sena)}</strong> cobrada en {cobro.medioPago.toLowerCase()}. Queda
            un saldo de {formatearPrecio(presupuesto.saldo)} para el retiro.
          </p>
          <p className="font-semibold">La seña no se reintegra si el cliente cancela el pedido.</p>
          <div className="flex flex-wrap justify-end gap-3">
            <Boton variante="secundario" onClick={() => setConfirmando(false)} disabled={enCurso}>
              Volver
            </Boton>
            <Boton cargando={enCurso} onClick={() => guardar(presupuesto)}>
              Confirmar cobro
            </Boton>
          </div>
        </Dialogo>
      )}
    </form>
  );
}

function Linea({ etiqueta, monto, fuerte }: { etiqueta: string; monto: number; fuerte?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${fuerte ? "font-semibold" : ""}`}>
      <dt>{etiqueta}</dt>
      <dd>{formatearPrecio(monto)}</dd>
    </div>
  );
}

/** El precio que calculó el servidor. La pantalla no calcula nada. */
function ResumenPresencial({
  presupuesto,
  calculando,
  conTorta,
}: {
  presupuesto?: PresupuestoPresencial;
  calculando: boolean;
  conTorta: boolean;
}) {
  return (
    <section aria-labelledby="titulo-resumen" className="flex flex-col gap-3 rounded-xl border border-line bg-paper p-5">
      <h2 id="titulo-resumen" className="font-serif text-2xl">
        Resumen
      </h2>
      {!presupuesto ? (
        <p role="status" className="text-sm text-ink-soft">
          {calculando ? "Calculando el precio…" : "Completá los datos del pedido para ver el precio."}
        </p>
      ) : (
        <dl aria-busy={calculando} className="flex flex-col gap-1.5 text-sm">
          {conTorta && presupuesto.precioBaseTorta !== null && (
            <>
              <p className="text-ink-soft">
                Torta de {presupuesto.pesoTotalKg} kg · {presupuesto.porcionesTotales} porciones
              </p>
              <Linea etiqueta="Precio por peso" monto={presupuesto.precioBaseTorta} />
              <Linea etiqueta="Estimación del negocio" monto={presupuesto.subtotalEstimacion} />
            </>
          )}
          {presupuesto.subtotalMesaDulce !== null && <Linea etiqueta="Mesa dulce" monto={presupuesto.subtotalMesaDulce} />}
          <div className="my-1 border-t border-line" />
          <Linea etiqueta="Total" monto={presupuesto.total} fuerte />
          <Linea etiqueta={`Seña (${presupuesto.porcentajeSena}%) a cobrar ahora`} monto={presupuesto.sena} fuerte />
          <Linea etiqueta="Saldo al retirar" monto={presupuesto.saldo} />
        </dl>
      )}
    </section>
  );
}
