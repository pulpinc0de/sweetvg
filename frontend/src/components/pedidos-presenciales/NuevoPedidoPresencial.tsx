"use client";

import Link from "next/link";
import { useState } from "react";
import { FormularioCliente } from "@/components/clientes/FormularioCliente";
import { BuscadorDeClientes } from "@/components/clientes/ListadoClientes";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useOpcionesPresenciales } from "@/hooks/usePedidosPresenciales";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type { ClienteResumen } from "@/types/clientes";
import type { PedidoPresencialRegistrado } from "@/types/pedidos-presenciales";
import { FormularioPedidoPresencial } from "./FormularioPedidoPresencial";

const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-4xl px-5 py-2 text-sm font-semibold";

/** El pedido que se toma en el local: primero se elige (o se registra) al cliente, después el pedido. */
export function NuevoPedidoPresencial() {
  const [cliente, setCliente] = useState<ClienteResumen | null>(null);
  const [registrandoCliente, setRegistrandoCliente] = useState(false);
  const [registro, setRegistro] = useState<PedidoPresencialRegistrado | null>(null);

  function empezarDeNuevo() {
    setCliente(null);
    setRegistro(null);
    setRegistrandoCliente(false);
  }

  return (
    <section className="flex flex-col gap-6">
      <Link href="/panel/pedidos" className="text-sm font-semibold text-terracotta-text hover:underline">
        ← Volver a los pedidos
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Nuevo pedido en el local</h1>
        <p className="text-ink-soft">Torta, mesa dulce o ambas. Se guarda cuando el cliente paga la seña.</p>
      </header>

      {registro && cliente ? (
        <Recibo registro={registro} cliente={cliente} alTomarOtro={empezarDeNuevo} />
      ) : !cliente ? (
        <section aria-labelledby="titulo-cliente" className="flex flex-col gap-4">
          <h2 id="titulo-cliente" className="font-serif text-2xl">
            1. ¿Para quién es?
          </h2>
          {registrandoCliente ? (
            <FormularioCliente
              textoGuardar="Registrar y continuar"
              alCancelar={() => setRegistrandoCliente(false)}
              alGuardar={(ficha) => {
                setRegistrandoCliente(false);
                setCliente(ficha);
              }}
            />
          ) : (
            <>
              <BuscadorDeClientes
                alElegir={setCliente}
                accionSinResultados={
                  <Boton onClick={() => setRegistrandoCliente(true)}>Registrar cliente nuevo</Boton>
                }
              />
              <div>
                <Boton variante="secundario" onClick={() => setRegistrandoCliente(true)}>
                  El cliente no está registrado
                </Boton>
              </div>
            </>
          )}
        </section>
      ) : (
        <>
          <ClienteElegido cliente={cliente} alCambiar={() => setCliente(null)} />
          {cliente.telefono ? (
            <PasoDelPedido cliente={cliente} alRegistrar={setRegistro} />
          ) : (
            <Alerta tono="error">
              Este cliente no tiene teléfono cargado y hace falta para tomarle un pedido.{" "}
              <Link href={`/panel/clientes/${cliente.id}`} className="font-semibold underline">
                Agregalo en su ficha
              </Link>{" "}
              y volvé a elegirlo.
            </Alerta>
          )}
        </>
      )}
    </section>
  );
}

function ClienteElegido({ cliente, alCambiar }: { cliente: ClienteResumen; alCambiar: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-muted p-4">
      <p>
        <span className="text-sm text-ink-soft">Cliente: </span>
        <span className="font-semibold">
          {cliente.nombre} {cliente.apellido}
        </span>
        {cliente.telefono && <span className="text-ink-soft"> · {cliente.telefono}</span>}
      </p>
      <Boton variante="secundario" onClick={alCambiar}>
        Cambiar cliente
      </Boton>
    </div>
  );
}

function PasoDelPedido({
  cliente,
  alRegistrar,
}: {
  cliente: ClienteResumen;
  alRegistrar: (registro: PedidoPresencialRegistrado) => void;
}) {
  const opciones = useOpcionesPresenciales();
  if (opciones.isPending) return <Cargando texto="Cargando las opciones…" />;
  if (opciones.isError) {
    return (
      <EstadoError mensajes={comoErrorDeApi(opciones.error).mensajes} alReintentar={() => void opciones.refetch()} />
    );
  }
  return <FormularioPedidoPresencial cliente={cliente} opciones={opciones.data} alRegistrar={alRegistrar} />;
}

function Recibo({
  registro,
  cliente,
  alTomarOtro,
}: {
  registro: PedidoPresencialRegistrado;
  cliente: ClienteResumen;
  alTomarOtro: () => void;
}) {
  const { cobro } = registro;
  return (
    <section aria-labelledby="titulo-recibo" className="flex max-w-xl flex-col gap-4">
      <Alerta tono="exito">
        El pedido N° {registro.numeroPedido} de {cliente.nombre} {cliente.apellido} quedó registrado y señado. Ya está
        en la agenda de producción.
      </Alerta>
      <h2 id="titulo-recibo" className="font-serif text-2xl">
        Comprobante de la seña
      </h2>
      <dl className="grid gap-x-6 gap-y-2 rounded-2xl border border-border bg-muted p-5 sm:grid-cols-[12rem_1fr]">
        <dt className="text-ink-soft">Total del pedido</dt>
        <dd className="font-semibold">{formatearPrecio(registro.total)}</dd>
        <dt className="text-ink-soft">Seña cobrada</dt>
        <dd className="font-semibold">
          {formatearPrecio(cobro.monto)} · {cobro.medioPago}
        </dd>
        {cobro.montoRecibido !== null && (
          <>
            <dt className="text-ink-soft">Dinero recibido</dt>
            <dd>{formatearPrecio(cobro.montoRecibido)}</dd>
            <dt className="text-ink-soft">Vuelto</dt>
            <dd className="text-lg font-semibold">{formatearPrecio(cobro.vuelto)}</dd>
          </>
        )}
        {cobro.comprobante && (
          <>
            <dt className="text-ink-soft">Número de operación</dt>
            <dd>{cobro.comprobante}</dd>
          </>
        )}
        <dt className="text-ink-soft">Saldo al retirar</dt>
        <dd className="font-semibold">{formatearPrecio(registro.saldo)}</dd>
      </dl>
      <div className="flex flex-wrap gap-3">
        <Link href={`/panel/pedidos/${registro.pedidoId}`} className={`${ENLACE} bg-terracotta text-white hover:bg-terracotta-dark`}>
          Ver el pedido
        </Link>
        <Boton variante="secundario" onClick={alTomarOtro}>
          Tomar otro pedido
        </Boton>
      </div>
    </section>
  );
}
