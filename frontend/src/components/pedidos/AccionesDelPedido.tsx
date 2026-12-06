"use client";

import { type FormEvent, useState } from "react";
import { CalendarioDeRetiro } from "@/components/compras/CalendarioDeRetiro";
import { SelectorDeHora } from "@/components/compras/SelectorDeHora";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoAreaDeTexto, CampoTexto } from "@/components/ui/Campo";
import { ConfirmarAccion, ResumenDeCambios } from "@/components/ui/ConfirmarAccion";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useCancelarPedidoNegocio, useModificarPedido } from "@/hooks/usePedidos";
import { useHorariosPresenciales } from "@/hooks/usePedidosPresenciales";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha } from "@/lib/formatos";
import { BotonAvanzar } from "./BotonAvanzar";
import type { CambiosDePedido, DetalleDePedidoNegocio as Detalle } from "@/types/pedidos";

const AVISO_CANCELACION =
  "Al cancelar este pedido la seña abonada no será devuelta al cliente. Esta acción no puede deshacerse.";

interface Props {
  pedido: Detalle;
  /** Avisa qué se hizo, para mostrarlo arriba del detalle. */
  alTerminar: (mensaje: string) => void;
}

/**
 * Modificar Pedido y Cancelar Pedido Presencial. Qué se puede hacer, y por qué no, lo informa el
 * servidor en el detalle: acá solo se muestra.
 */
export function AccionesDelPedido({ pedido, alTerminar }: Props) {
  const [modificando, setModificando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const { motivoSinModificar, motivoSinCancelar } = pedido.acciones;
  // Un pedido terminado no tiene acciones: no hace falta explicar nada.
  if (pedido.estado === "Cancelado" || pedido.estado === "Entregado") return null;

  if (modificando) {
    return (
      <FormularioModificar
        pedido={pedido}
        alCancelar={() => setModificando(false)}
        alGuardar={() => {
          setModificando(false);
          alTerminar("Los cambios del pedido se guardaron.");
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-3">
        <BotonAvanzar
          pedido={{
            id: pedido.id,
            numero: pedido.numero,
            estado: pedido.estado,
            siguienteEstado: pedido.acciones.siguienteEstado,
            saldoPendiente: pedido.comercial.saldoPendiente,
          }}
          alAvanzar={alTerminar}
        />
        <Boton variante="secundario" disabled={Boolean(motivoSinModificar)} onClick={() => setModificando(true)}>
          Modificar pedido
        </Boton>
        <Boton variante="peligro" disabled={Boolean(motivoSinCancelar)} onClick={() => setCancelando(true)}>
          Cancelar pedido
        </Boton>
      </div>
      {motivoSinModificar && <p className="text-sm text-ink-soft">{motivoSinModificar}</p>}
      {motivoSinCancelar && <p className="text-sm text-ink-soft">{motivoSinCancelar}</p>}
      <DialogoCancelar
        pedido={pedido}
        abierto={cancelando}
        alCerrar={() => setCancelando(false)}
        alCancelado={() => {
          setCancelando(false);
          alTerminar("El pedido se canceló y salió de la agenda de producción.");
        }}
      />
    </div>
  );
}

function DialogoCancelar({
  pedido,
  abierto,
  alCerrar,
  alCancelado,
}: {
  pedido: Detalle;
  abierto: boolean;
  alCerrar: () => void;
  alCancelado: () => void;
}) {
  const cancelar = useCancelarPedidoNegocio(pedido.id);
  const [motivo, setMotivo] = useState("");
  const error = cancelar.error ? comoErrorDeApi(cancelar.error) : null;

  function cerrar() {
    cancelar.reset();
    setMotivo("");
    alCerrar();
  }

  function confirmar(e: FormEvent) {
    e.preventDefault();
    cancelar.mutate({ estadoVisto: pedido.estado, motivo }, { onSuccess: alCancelado });
  }

  return (
    <Dialogo abierto={abierto} titulo={`¿Cancelar el pedido N° ${pedido.numero}?`} alCerrar={cerrar} bloqueado={cancelar.isPending}>
      <form onSubmit={confirmar} noValidate className="flex flex-col gap-4">
        <Alerta tono="error">{AVISO_CANCELACION}</Alerta>
        <CampoAreaDeTexto
          etiqueta="Motivo de la cancelación"
          required
          maxLength={200}
          value={motivo}
          disabled={cancelar.isPending}
          error={error?.errores.motivo?.[0]}
          onChange={(e) => {
            cancelar.reset();
            setMotivo(e.target.value);
          }}
        />
        <Alerta tono="error" mensajes={error?.erroresGenerales ?? []} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar} disabled={cancelar.isPending}>
            Volver
          </Boton>
          <Boton type="submit" variante="peligro" cargando={cancelar.isPending} disabled={motivo.trim() === ""}>
            Confirmar cancelación
          </Boton>
        </div>
      </form>
    </Dialogo>
  );
}

function FormularioModificar({
  pedido,
  alGuardar,
  alCancelar,
}: {
  pedido: Detalle;
  alGuardar: () => void;
  alCancelar: () => void;
}) {
  const modificar = useModificarPedido(pedido.id);
  const permitidos = new Set(pedido.acciones.camposModificables);
  const conTorta = pedido.comercial.tipoPedido !== "MesaDulce";
  const [fecha, setFecha] = useState(pedido.control.retiro.fecha);
  const [hora, setHora] = useState(pedido.control.retiro.hora);
  const [tematica, setTematica] = useState(pedido.diseno.tematica ?? "");
  const [dedicatoria, setDedicatoria] = useState(pedido.diseno.dedicatoria ?? "");
  const [notas, setNotas] = useState(pedido.control.notasProduccion ?? "");

  const error = modificar.error ? comoErrorDeApi(modificar.error) : null;
  const errorDe = (campo: string) => error?.errores[campo]?.[0];
  const cambioElRetiro = fecha !== pedido.control.retiro.fecha || hora !== pedido.control.retiro.hora;

  const [confirmando, setConfirmando] = useState(false);

  function revisar(e: FormEvent) {
    e.preventDefault();
    modificar.reset();
    setConfirmando(true);
  }

  function guardar() {
    const cambios: CambiosDePedido = { estadoVisto: pedido.estado };
    if (permitidos.has("fechaRetiro") && cambioElRetiro) Object.assign(cambios, { fecha, hora });
    if (permitidos.has("tematica")) cambios.tematica = tematica;
    if (permitidos.has("dedicatoria") && conTorta) cambios.dedicatoria = dedicatoria;
    if (permitidos.has("notasProduccion")) cambios.notasProduccion = notas;
    // Si el servidor rechaza algo, se cierra la confirmación y el error queda junto a su campo.
    modificar.mutate(cambios, { onSuccess: alGuardar, onError: () => setConfirmando(false) });
  }

  const retiroDe = (dia: string, horario: string) => (dia ? `${formatearFecha(dia)} ${horario}`.trim() : "");

  return (
    <form onSubmit={revisar} noValidate className="flex flex-col gap-4 rounded-2xl border border-border p-5">
      <h2 className="font-serif text-2xl">Modificar pedido</h2>
      <Alerta tono="info">
        Lo que hace al precio (cubierta, pisos, sabores, rellenos y mesa dulce) no se puede modificar.
        {!permitidos.has("fechaRetiro") && " Como el pedido ya está en producción, tampoco la fecha de retiro ni la dedicatoria."}
      </Alerta>

      {permitidos.has("fechaRetiro") && (
        <SelectorDeRetiro
          tipo={pedido.comercial.tipoPedido}
          fecha={fecha}
          hora={hora}
          deshabilitado={modificar.isPending}
          errores={{ fecha: errorDe("fecha"), hora: errorDe("hora") }}
          alCambiar={(nuevaFecha, nuevaHora) => {
            modificar.reset();
            setFecha(nuevaFecha);
            setHora(nuevaHora);
          }}
        />
      )}
      {permitidos.has("tematica") && (
        <CampoAreaDeTexto
          etiqueta={conTorta ? "Temática y decoración" : "Temática"}
          maxLength={1000}
          value={tematica}
          disabled={modificar.isPending}
          error={errorDe("tematica")}
          onChange={(e) => setTematica(e.target.value)}
        />
      )}
      {permitidos.has("dedicatoria") && conTorta && (
        <CampoTexto
          etiqueta="Dedicatoria"
          maxLength={150}
          value={dedicatoria}
          disabled={modificar.isPending}
          error={errorDe("dedicatoria")}
          onChange={(e) => setDedicatoria(e.target.value)}
        />
      )}
      {permitidos.has("notasProduccion") && (
        <CampoAreaDeTexto
          etiqueta="Notas de producción"
          ayuda="Indicaciones internas para quien prepara el pedido."
          maxLength={1000}
          value={notas}
          disabled={modificar.isPending}
          error={errorDe("notasProduccion")}
          onChange={(e) => setNotas(e.target.value)}
        />
      )}

      <Alerta tono="error" mensajes={error?.erroresGenerales ?? []} />
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" cargando={modificar.isPending}>
          Guardar cambios
        </Boton>
        <Boton variante="secundario" onClick={alCancelar} disabled={modificar.isPending}>
          Cancelar
        </Boton>
      </div>
      <ConfirmarAccion
        abierto={confirmando}
        titulo={`¿Guardar los cambios del pedido N° ${pedido.numero}?`}
        textoConfirmar="Sí, guardar cambios"
        cargando={modificar.isPending}
        alConfirmar={guardar}
        alCancelar={() => setConfirmando(false)}
      >
        <ResumenDeCambios
          filas={[
            [
              "Retiro",
              retiroDe(pedido.control.retiro.fecha, pedido.control.retiro.hora),
              permitidos.has("fechaRetiro") ? retiroDe(fecha, hora) : retiroDe(pedido.control.retiro.fecha, pedido.control.retiro.hora),
            ],
            ["Temática", pedido.diseno.tematica ?? "", permitidos.has("tematica") ? tematica.trim() : pedido.diseno.tematica ?? ""],
            [
              "Dedicatoria",
              pedido.diseno.dedicatoria ?? "",
              permitidos.has("dedicatoria") && conTorta ? dedicatoria.trim() : pedido.diseno.dedicatoria ?? "",
            ],
            [
              "Notas de producción",
              pedido.control.notasProduccion ?? "",
              permitidos.has("notasProduccion") ? notas.trim() : pedido.control.notasProduccion ?? "",
            ],
          ]}
        />
      </ConfirmarAccion>
    </form>
  );
}

/** El día y la hora de retiro, con los que se ofrecen según el tipo de pedido. */
function SelectorDeRetiro({
  tipo,
  fecha,
  hora,
  deshabilitado,
  errores,
  alCambiar,
}: {
  tipo: Detalle["comercial"]["tipoPedido"];
  fecha: string;
  hora: string;
  deshabilitado: boolean;
  errores: { fecha?: string; hora?: string };
  alCambiar: (fecha: string, hora: string) => void;
}) {
  const horarios = useHorariosPresenciales(tipo);
  if (horarios.isPending) return <Cargando texto="Cargando las fechas disponibles…" />;
  if (horarios.isError) {
    return <EstadoError mensajes={comoErrorDeApi(horarios.error).mensajes} alReintentar={() => void horarios.refetch()} />;
  }
  const dia = horarios.data.dias.find((d) => d.fecha === fecha);
  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
      <CalendarioDeRetiro
        etiqueta="Día de retiro"
        dias={horarios.data.dias}
        hoy={horarios.data.hoy}
        valor={fecha}
        deshabilitado={deshabilitado}
        error={errores.fecha}
        alElegir={(elegida) => alCambiar(elegida, "")}
      />
      <SelectorDeHora
        etiqueta="Hora de retiro"
        horas={dia?.horas ?? []}
        horasPasadas={dia?.horasPasadas ?? []}
        valor={hora}
        sinDia={fecha === ""}
        deshabilitado={deshabilitado}
        error={errores.hora}
        alElegir={(elegida) => alCambiar(fecha, elegida)}
      />
    </div>
  );
}
