"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { type ReactNode, useState } from "react";
import { DialogoDeCobro } from "@/components/pedidos-presenciales/DialogoDeCobro";
import { Boton } from "@/components/ui/Boton";
import { Alerta } from "@/components/ui/Alerta";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useDetalleDePedido } from "@/hooks/usePedidos";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha, formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { DetalleDePedidoNegocio as Detalle } from "@/types/pedidos";
import { AccionesDelPedido } from "./AccionesDelPedido";
import { Telefono, tonoDeEstado, tonoDePago } from "./compartido";

export function DetalleDePedidoPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <DetalleDePedidoNegocio id={id} />;
}

/** "Consultar Detalle de Pedido": todo lo del pedido, por bloques, sin modificar nada. */
export function DetalleDePedidoNegocio({ id }: { id: string }) {
  const consulta = useDetalleDePedido(id);
  const [aviso, setAviso] = useState<string | null>(null);

  if (consulta.isPending) return <Cargando texto="Buscando el pedido…" />;
  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <EstadoError
        mensajes={error.mensajes}
        // Un pedido que no existe no se arregla reintentando.
        alReintentar={error.status === 404 ? undefined : () => void consulta.refetch()}
      />
    );
  }

  const pedido = consulta.data;
  return (
    <section aria-labelledby="titulo-pedido" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/panel/pedidos" className="text-sm font-semibold text-terracotta-text underline">
          ← Volver a los pedidos
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 id="titulo-pedido" className="font-serif text-3xl">
            Pedido N° {pedido.numero}
          </h1>
          <Insignia tono={tonoDeEstado(pedido.estado)}>{pedido.estadoEtiqueta}</Insignia>
        </div>
        <p className="text-ink-soft">
          {pedido.comercial.tipoPedidoEtiqueta} · {pedido.comercial.canalEtiqueta} · Registrado el{" "}
          {formatearMomento(pedido.fechaPedido)} hs
        </p>
        {pedido.control.motivoCancelacion && (
          <Alerta tono="info">Motivo de la cancelación: {pedido.control.motivoCancelacion}</Alerta>
        )}
      </div>

      {aviso && <Alerta tono="exito">{aviso}</Alerta>}
      <AccionesDelPedido pedido={pedido} alTerminar={setAviso} />

      <div className="grid gap-6 lg:grid-cols-2">
        <BloqueCliente pedido={pedido} />
        <BloqueComercial pedido={pedido} />
      </div>
      {pedido.torta && <BloqueTorta torta={pedido.torta} />}
      {pedido.mesaDulce && <BloqueMesaDulce mesaDulce={pedido.mesaDulce} />}
      {pedido.insumos && <BloqueInsumos insumos={pedido.insumos} />}
      <BloqueDiseno pedido={pedido} />
      <BloqueControl pedido={pedido} />
    </section>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = `bloque-${titulo.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 rounded-2xl border border-border p-5">
      <h2 id={id} className="font-serif text-2xl">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-ink-soft">{etiqueta}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

function BloqueCliente({ pedido }: { pedido: Detalle }) {
  const { cliente } = pedido;
  return (
    <Bloque titulo="Cliente">
      <dl className="grid gap-3 sm:grid-cols-2">
        <Dato etiqueta="Nombre">
          {cliente.nombre} {cliente.apellido}
        </Dato>
        <Dato etiqueta="Teléfono">
          <Telefono numero={cliente.telefono} />
        </Dato>
        <Dato etiqueta="Correo">{cliente.email ?? "Sin correo"}</Dato>
      </dl>
    </Bloque>
  );
}

/** Mostrar el botón es solo comodidad: qué se puede cobrar lo decide el servidor al abrir el diálogo. */
const ESTADOS_SIN_COBRO = ["Cancelado", "Entregado"];

function BloqueComercial({ pedido }: { pedido: Detalle }) {
  const { comercial } = pedido;
  const [cobrando, setCobrando] = useState(false);
  const puedeCobrar = !ESTADOS_SIN_COBRO.includes(pedido.estado) && comercial.saldoPendiente > 0;
  return (
    <Bloque titulo="Datos comerciales">
      <dl className="grid gap-3 sm:grid-cols-2">
        <Dato etiqueta="Precio total">{formatearPrecio(comercial.montoTotal)}</Dato>
        <Dato etiqueta={`Seña (${comercial.porcentajeSena}%)`}>
          {formatearPrecio(comercial.montoSena)}
        </Dato>
        <Dato etiqueta="Abonado">{formatearPrecio(comercial.montoAbonado)}</Dato>
        <Dato etiqueta="Saldo pendiente">{formatearPrecio(comercial.saldoPendiente)}</Dato>
        <Dato etiqueta="Estado del pago">
          <Insignia tono={tonoDePago(comercial.estadoPago)}>{comercial.estadoPagoEtiqueta}</Insignia>
        </Dato>
      </dl>
      {puedeCobrar && (
        <div>
          <Boton variante="secundario" onClick={() => setCobrando(true)}>
            Registrar cobro
          </Boton>
          <DialogoDeCobro pedidoId={pedido.id} abierto={cobrando} alCerrar={() => setCobrando(false)} />
        </div>
      )}
    </Bloque>
  );
}

function BloqueTorta({ torta }: { torta: NonNullable<Detalle["torta"]> }) {
  const { estimacion } = torta;
  return (
    <Bloque titulo="Torta">
      {torta.cubierta && (
        <dl>
          <Dato etiqueta="Cubierta">{torta.cubierta}</Dato>
        </dl>
      )}
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Pisos de la torta</caption>
          <thead className="bg-muted text-ink-soft">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Piso</th>
              <th scope="col" className="px-4 py-3 font-semibold">Forma</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Peso</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Porciones</th>
              <th scope="col" className="px-4 py-3 font-semibold">Sabor y relleno</th>
            </tr>
          </thead>
          <tbody>
            {torta.pisos.map((piso) => (
              <tr key={piso.numeroPiso} className="border-t border-border">
                <td className="px-4 py-3">{piso.numeroPiso}</td>
                <td className="px-4 py-3">
                  {piso.forma}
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
            <tr className="border-t-2 border-input bg-muted">
              <th scope="row" colSpan={2} className="px-4 py-3 text-right font-semibold">
                Total
              </th>
              <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                {torta.pesoTotalKg} kg
              </td>
              <td className="px-4 py-3 text-right font-semibold">{torta.porcionesTotales}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      {estimacion ? (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">Desglose del precio</h3>
          <dl className="grid gap-3 sm:grid-cols-3">
            {estimacion.precioKiloCubierta !== null && (
              <Dato etiqueta="Precio del kilo de la cubierta">{formatearPrecio(estimacion.precioKiloCubierta)}</Dato>
            )}
            {estimacion.montoFijoCubierta !== null && (
              <Dato etiqueta="Monto fijo de la cubierta">{formatearPrecio(estimacion.montoFijoCubierta)}</Dato>
            )}
            {estimacion.costoDiseno !== null && (
              <Dato etiqueta="Diseño">{formatearPrecio(estimacion.costoDiseno)}</Dato>
            )}
            {estimacion.montoInsumosEspeciales !== null && (
              <Dato etiqueta="Insumos especiales">
                {formatearPrecio(estimacion.montoInsumosEspeciales)}
                {estimacion.descripcionInsumosEspeciales && (
                  <span className="block font-normal text-ink-soft">
                    {estimacion.descripcionInsumosEspeciales}
                  </span>
                )}
              </Dato>
            )}
            <Dato etiqueta="Mano de obra">
              {formatearPrecio(estimacion.manoObra)}
              <span className="block font-normal text-ink-soft">
                {estimacion.horasManoObra.toLocaleString("es-AR")} h
                {estimacion.horasManoObraPorKilo !== null &&
                  ` (${estimacion.horasManoObraPorKilo.toLocaleString("es-AR")} h por kilo)`}{" "}
                × {formatearPrecio(estimacion.valorHoraAplicado)}
              </span>
            </Dato>
            <Dato etiqueta="Agregados al precio por peso">{formatearPrecio(estimacion.subtotal)}</Dato>
          </dl>
        </div>
      ) : (
        <p className="text-sm text-ink-soft">Este pedido no tiene desglose del precio.</p>
      )}
    </Bloque>
  );
}

function BloqueMesaDulce({ mesaDulce }: { mesaDulce: NonNullable<Detalle["mesaDulce"]> }) {
  return (
    <Bloque titulo="Mesa dulce">
      {mesaDulce.items.length === 0 ? (
        <p className="text-sm text-ink-soft">Sin productos cargados.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Productos de la mesa dulce</caption>
            <thead className="bg-muted text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Producto</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Unidades</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Precio unitario</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {mesaDulce.items.map((item) => (
                <tr key={item.nombre} className="border-t border-border">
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
            <tfoot>
              <tr className="border-t-2 border-input bg-muted">
                <th scope="row" colSpan={3} className="px-4 py-3 text-right font-semibold">
                  Subtotal de la mesa dulce
                </th>
                <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                  {formatearPrecio(mesaDulce.subtotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Bloque>
  );
}

/** Una cantidad con hasta tres decimales y coma decimal, con su unidad. */
const cantidad = (valor: number, unidad: string) =>
  `${valor.toLocaleString("es-AR", { maximumFractionDigits: 3 })} ${unidad}`;

/** Los insumos del pedido: lo que necesita, lo reservado, lo ya usado y lo que falta. Lo calcula el servidor. */
function BloqueInsumos({ insumos }: { insumos: NonNullable<Detalle["insumos"]> }) {
  return (
    <Bloque titulo="Insumos">
      {insumos.avisos.length > 0 && <Alerta tono="error" mensajes={insumos.avisos} />}
      {insumos.insumos.length === 0 ? (
        <p className="text-sm text-ink-soft">Este pedido no lleva insumos con receta.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Insumos del pedido</caption>
            <thead className="text-ink-soft">
              <tr>
                <th scope="col" className="py-2 font-semibold">Insumo</th>
                <th scope="col" className="py-2 text-right font-semibold">Necesita</th>
                <th scope="col" className="py-2 text-right font-semibold">Reservado</th>
                <th scope="col" className="py-2 text-right font-semibold">Usado</th>
                <th scope="col" className="py-2 text-right font-semibold">Falta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {insumos.insumos.map((i) => (
                <tr key={i.insumoId}>
                  <td className="py-2">
                    {i.insumo}
                    {i.venceAntesDelRetiro && (
                      <span className="ml-2">
                        <Insignia tono="aviso">Vence antes del retiro</Insignia>
                      </span>
                    )}
                  </td>
                  <td className="py-2 text-right whitespace-nowrap">{cantidad(i.necesario, i.unidad)}</td>
                  <td className="py-2 text-right whitespace-nowrap">{cantidad(i.reservado, i.unidad)}</td>
                  <td className="py-2 text-right whitespace-nowrap">{cantidad(i.consumido, i.unidad)}</td>
                  <td
                    className={`py-2 text-right whitespace-nowrap ${i.faltante > 0 ? "font-semibold text-error" : ""}`}
                  >
                    {cantidad(i.faltante, i.unidad)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Bloque>
  );
}

function BloqueDiseno({ pedido }: { pedido: Detalle }) {
  const { diseno } = pedido;
  return (
    <Bloque titulo="Diseño">
      <dl className="grid gap-3 sm:grid-cols-2">
        <Dato etiqueta="Temática y decoración">{diseno.tematica ?? "Sin indicar"}</Dato>
        <Dato etiqueta="Dedicatoria">{diseno.dedicatoria ?? "Sin dedicatoria"}</Dato>
      </dl>
      {diseno.imagenes.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5" aria-label="Imágenes de referencia">
          {diseno.imagenes.map((imagen, indice) => (
            <li key={imagen.ruta}>
              <a href={imagen.url} target="_blank" rel="noreferrer">
                {/* La dirección es temporal y firmada: no pasa por el optimizador de imágenes. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagen.url}
                  alt={`Imagen de referencia ${indice + 1}`}
                  className="aspect-square w-full rounded-xl border border-border object-cover"
                />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-soft">Sin imágenes de referencia.</p>
      )}
    </Bloque>
  );
}

function BloqueControl({ pedido }: { pedido: Detalle }) {
  const { control } = pedido;
  return (
    <Bloque titulo="Control">
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Dato etiqueta="Retiro acordado">{formatearMomento(control.fechaRetiro)} hs</Dato>
        {control.fechaLimiteSena && (
          <Dato etiqueta="Plazo para pagar la seña">
            {formatearMomento(control.fechaLimiteSena)} hs
          </Dato>
        )}
        {control.fechaAcreditacionSena && (
          <Dato etiqueta="Seña acreditada">{formatearMomento(control.fechaAcreditacionSena)} hs</Dato>
        )}
        {control.fechaLimiteCancelacion && (
          <Dato etiqueta="Plazo de cancelación">
            {control.cancelacionVigente
              ? `Hasta el ${formatearMomento(control.fechaLimiteCancelacion)} hs`
              : "Vencido o no aplica"}
          </Dato>
        )}
        {control.ordenDeProduccion && (
          <Dato etiqueta="Orden de producción">
            {control.ordenDeProduccion.estado}
            <span className="block font-normal text-ink-soft">
              Empezar el {formatearFecha(control.ordenDeProduccion.fechaInicioSugerida)} ·{" "}
              {control.ordenDeProduccion.tiempoEstimadoDias}{" "}
              {control.ordenDeProduccion.tiempoEstimadoDias === 1 ? "día" : "días"} de trabajo
            </span>
          </Dato>
        )}
      </dl>

      {control.notasProduccion && (
        <Alerta tono="info">Notas de producción: {control.notasProduccion}</Alerta>
      )}
      {control.notaParaCliente && (
        <p className="text-sm">
          <span className="text-ink-soft">Nota que se le envió al cliente: </span>
          {control.notaParaCliente}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="font-semibold">Historial de estados</h3>
        <ol className="flex flex-col gap-2 border-l-2 border-border pl-4">
          {control.historial.map((cambio) => (
            <li key={`${cambio.estado}-${cambio.fechaHora}`} className="text-sm">
              <span className="font-semibold">{cambio.estadoEtiqueta}</span>
              {cambio.estadoAnteriorEtiqueta && (
                <span className="text-ink-soft"> (antes: {cambio.estadoAnteriorEtiqueta})</span>
              )}
              <span className="block text-ink-soft">
                {formatearMomento(cambio.fechaHora)} hs · {cambio.usuario ?? "Automático (sistema)"}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="font-semibold">Pagos</h3>
        {control.pagos.length === 0 ? (
          <p className="text-sm text-ink-soft">Todavía no hay pagos registrados.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Pagos del pedido</caption>
              <thead className="bg-muted text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Fecha</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Concepto</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Medio</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Monto</th>
                </tr>
              </thead>
              <tbody>
                {control.pagos.map((pago) => (
                  <tr key={`${pago.fechaHora}-${pago.monto}`} className="border-t border-border">
                    <td className="px-4 py-3 whitespace-nowrap">{formatearMomento(pago.fechaHora)} hs</td>
                    <td className="px-4 py-3">{pago.tipoEtiqueta}</td>
                    <td className="px-4 py-3">
                      {pago.medioPago}
                      {pago.comprobante && (
                        <span className="block text-ink-soft">Operación {pago.comprobante}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{pago.estadoEtiqueta}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">{formatearPrecio(pago.monto)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Bloque>
  );
}
