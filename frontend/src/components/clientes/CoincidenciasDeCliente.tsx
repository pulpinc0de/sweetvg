"use client";

import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Insignia } from "@/components/ui/Insignia";
import { formatearFecha } from "@/lib/formatos";
import type { ClienteFicha } from "@/types/clientes";

interface Props {
  /** El aviso del servidor. */
  mensaje: string;
  coincidencias: ClienteFicha[];
  registrando: boolean;
  alElegir: (ficha: ClienteFicha) => void;
  alRegistrarIgual: () => void;
  alCorregir: () => void;
}

/**
 * Ya hay clientes con el mismo nombre y apellido: el operador decide si es uno de ellos o si es
 * otra persona (dos personas pueden llamarse igual; el teléfono las distingue).
 */
export function CoincidenciasDeCliente({
  mensaje,
  coincidencias,
  registrando,
  alElegir,
  alRegistrarIgual,
  alCorregir,
}: Props) {
  return (
    <section
      aria-labelledby="titulo-coincidencias"
      className="flex max-w-xl flex-col gap-4 rounded-2xl border border-border bg-butter/40 p-5"
    >
      <h2 id="titulo-coincidencias" className="font-serif text-xl">
        ¿Es alguno de estos clientes?
      </h2>
      <Alerta tono="info">{mensaje}</Alerta>
      <ul className="flex flex-col gap-3">
        {coincidencias.map((cliente) => {
          const activo = cliente.estado === "Activo";
          return (
            <li
              key={cliente.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
            >
              <div className="flex flex-col gap-1 text-sm">
                <span className="flex flex-wrap items-center gap-2 text-base font-semibold">
                  {cliente.nombre} {cliente.apellido}
                  {!activo && <Insignia tono="apagado">Dado de baja</Insignia>}
                </span>
                <span>Teléfono: {cliente.telefono ?? "sin teléfono"}</span>
                <span>Correo: {cliente.email ?? "sin correo"}</span>
                <span className="text-ink-soft">
                  Alta {cliente.canalAlta === "Online" ? "en la tienda online" : "en el local"} el{" "}
                  {formatearFecha(cliente.fechaRegistro)}
                  {cliente.tieneCuentaOnline ? " · tiene cuenta online" : ""} · Última compra:{" "}
                  {formatearFecha(cliente.fechaUltimaCompra, "todavía no compró")}
                </span>
              </div>
              {activo ? (
                <Boton
                  variante="secundario"
                  aria-label={`Es ${cliente.nombre} ${cliente.apellido}, teléfono ${cliente.telefono ?? "sin teléfono"}`}
                  onClick={() => alElegir(cliente)}
                  disabled={registrando}
                >
                  Es este cliente
                </Boton>
              ) : (
                <span className="max-w-48 text-sm text-ink-soft">
                  Si es este cliente, el Administrador puede reactivarlo desde su ficha.
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Boton onClick={alRegistrarIgual} cargando={registrando}>
          Es otra persona, registrar igual
        </Boton>
        <Boton variante="texto" onClick={alCorregir} disabled={registrando}>
          Corregir los datos
        </Boton>
      </div>
    </section>
  );
}
