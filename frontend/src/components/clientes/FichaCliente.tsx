"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import {
  useCliente,
  useDarDeBajaCliente,
  useHistorialCliente,
  useReactivarCliente,
} from "@/hooks/useClientes";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { comoTexto } from "@/lib/formularios";
import { formatearFecha, formatearMomento, formatearPrecio } from "@/lib/formatos";
import type { ClienteFicha } from "@/types/clientes";
import { FormularioCliente } from "./FormularioCliente";

const VOLVER = (
  <Link href="/panel/clientes" className="text-sm font-semibold text-terracotta-text hover:underline">
    ← Volver a clientes
  </Link>
);

/** Lee el identificador de la dirección. Va aparte para poder envolverlo en `Suspense`. */
export function FichaPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <FichaCliente id={id} />;
}

export function FichaCliente({ id }: { id: string }) {
  const consulta = useCliente(id);
  const recienCreado = useSearchParams().get("alta") === "1";
  const [editando, setEditando] = useState(false);
  const [avisos, setAvisos] = useState<string[]>([]);

  if (consulta.isPending) return <Cargando texto="Cargando la ficha…" />;

  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <div className="flex flex-col gap-4">
        {VOLVER}
        {error.status === 404 ? (
          <EstadoVacio
            titulo="No encontramos a este cliente"
            texto="Puede que la dirección esté mal escrita. Buscalo de nuevo desde el listado."
          />
        ) : (
          <EstadoError
            mensajes={error.mensajes}
            alReintentar={error.status === 403 ? undefined : () => void consulta.refetch()}
          />
        )}
      </div>
    );
  }

  const ficha = consulta.data;
  const activo = ficha.estado === "Activo";

  return (
    <section className="flex flex-col gap-6">
      {VOLVER}

      <header className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl">
          {ficha.nombre} {ficha.apellido}
        </h1>
        <Insignia tono={activo ? "ok" : "apagado"}>{activo ? "Activo" : "Dado de baja"}</Insignia>
      </header>

      {recienCreado && avisos.length === 0 && (
        <Alerta tono="exito" mensajes={["El cliente se registró."]} />
      )}
      <Alerta tono="exito" mensajes={avisos} />

      {editando ? (
        <FormularioCliente
          ficha={ficha}
          alCancelar={() => setEditando(false)}
          alGuardar={() => {
            setEditando(false);
            setAvisos(["Los cambios se guardaron."]);
          }}
        />
      ) : (
        <>
          <DatosDeLaFicha ficha={ficha} />
          <Acciones
            ficha={ficha}
            alEditar={() => {
              setAvisos([]);
              setEditando(true);
            }}
            alTerminarAccion={(mensaje) => setAvisos([mensaje])}
          />
        </>
      )}

      <Historial id={ficha.id} />
    </section>
  );
}

function DatosDeLaFicha({ ficha }: { ficha: ClienteFicha }) {
  const datos: [string, string][] = [
    ["Teléfono", comoTexto(ficha.telefono)],
    ["Correo electrónico", comoTexto(ficha.email)],
    ["Alta", `${formatearFecha(ficha.fechaRegistro)} · ${ficha.canalAlta === "Online" ? "tienda online" : "en el local"}`],
    ["Cuenta en la tienda", ficha.tieneCuentaOnline ? "Sí" : "No"],
    ["Última compra", formatearFecha(ficha.fechaUltimaCompra, "Todavía no compró")],
    ["Nota interna", comoTexto(ficha.notaInterna, "Sin notas")],
  ];

  return (
    <dl className="grid max-w-2xl gap-x-6 gap-y-3 rounded-2xl border border-border bg-muted p-5 sm:grid-cols-[11rem_1fr]">
      {datos.map(([titulo, valor]) => (
        <div key={titulo} className="contents">
          <dt className="text-sm font-semibold text-ink-soft">{titulo}</dt>
          <dd className="whitespace-pre-line">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

interface PropsAcciones {
  ficha: ClienteFicha;
  alEditar: () => void;
  alTerminarAccion: (mensaje: string) => void;
}

function Acciones({ ficha, alEditar, alTerminarAccion }: PropsAcciones) {
  const [abierta, setAbierta] = useState<"baja" | "reactivar" | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const baja = useDarDeBajaCliente(ficha.id);
  const reactivar = useReactivarCliente(ficha.id);
  // Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos.
  const esAdministrador = useSesion().data?.rol === "Administrador";
  const activo = ficha.estado === "Activo";
  const ocupado = baja.isPending || reactivar.isPending;
  const nombre = `${ficha.nombre} ${ficha.apellido}`;
  const { modificar, darDeBaja } = ficha.restricciones;

  function cerrar() {
    setAbierta(null);
    setErrores([]);
  }

  const alFallar = (error: unknown) => setErrores(comoErrorDeApi(error).mensajes);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <Boton variante="secundario" disabled={Boolean(modificar)} onClick={alEditar}>
          Editar datos
        </Boton>
        {esAdministrador &&
          (activo ? (
            <Boton variante="peligro" disabled={Boolean(darDeBaja)} onClick={() => setAbierta("baja")}>
              Dar de baja
            </Boton>
          ) : (
            <Boton onClick={() => setAbierta("reactivar")}>Reactivar cliente</Boton>
          ))}
      </div>
      {/* El servidor explica por qué una acción no está disponible. */}
      {modificar && <p className="max-w-xl text-sm text-ink-soft">{modificar}</p>}
      {esAdministrador && activo && darDeBaja && (
        <p className="max-w-xl text-sm text-ink-soft">{darDeBaja}</p>
      )}

      <Dialogo abierto={abierta === "baja"} titulo={`¿Dar de baja a ${nombre}?`} alCerrar={cerrar} bloqueado={ocupado}>
        <p>
          No va a poder entrar a la tienda online ni elegirse en el local. Su historial de compras y
          pedidos se conserva, y podés reactivarlo más adelante.
        </p>
        <Alerta tono="error" mensajes={errores} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar} disabled={ocupado}>
            Cancelar
          </Boton>
          <Boton
            variante="peligro"
            cargando={baja.isPending}
            onClick={() =>
              baja.mutate(undefined, {
                onError: alFallar,
                onSuccess: () => {
                  cerrar();
                  alTerminarAccion("El cliente se dio de baja.");
                },
              })
            }
          >
            Confirmar baja
          </Boton>
        </div>
      </Dialogo>

      <Dialogo
        abierto={abierta === "reactivar"}
        titulo={`¿Reactivar a ${nombre}?`}
        alCerrar={cerrar}
        bloqueado={ocupado}
      >
        <p>Vuelve a estar activo: puede usar la tienda online (si tiene cuenta) y elegirse en el local.</p>
        <Alerta tono="error" mensajes={errores} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar} disabled={ocupado}>
            Cancelar
          </Boton>
          <Boton
            cargando={reactivar.isPending}
            onClick={() =>
              reactivar.mutate(undefined, {
                onError: alFallar,
                onSuccess: () => {
                  cerrar();
                  alTerminarAccion("El cliente se reactivó.");
                },
              })
            }
          >
            Reactivar cliente
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}

/** Los pedidos personalizados y las compras del cliente, de lo más reciente a lo más antiguo. */
function Historial({ id }: { id: string }) {
  const consulta = useHistorialCliente(id);

  let contenido;
  if (consulta.isPending) {
    contenido = <Cargando texto="Cargando el historial…" />;
  } else if (consulta.isError) {
    contenido = (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  } else if (consulta.data.length === 0) {
    contenido = (
      <EstadoVacio
        titulo="Sin movimientos"
        texto="El cliente seleccionado no registra transacciones en el historial."
      />
    );
  } else {
    contenido = (
      <ul className="flex flex-col gap-3">
        {consulta.data.map((movimiento) => (
          <li key={`${movimiento.tipo}-${movimiento.id}`} className="rounded-2xl border border-border p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">
                {movimiento.tipo === "Pedido" ? (
                  <Link
                    href={`/panel/pedidos/${movimiento.id}`}
                    className="text-terracotta-text hover:underline"
                  >
                    {movimiento.tipoEtiqueta} N° {movimiento.numero}
                  </Link>
                ) : (
                  `${movimiento.tipoEtiqueta} N° ${movimiento.numero}`
                )}
              </p>
              <p className="font-semibold">{formatearPrecio(movimiento.montoTotal)}</p>
            </div>
            <p className="text-sm text-ink-soft">
              {formatearMomento(movimiento.fecha)} · {movimiento.estadoEtiqueta}
            </p>
            {movimiento.productos.length > 0 ? (
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer text-terracotta-text">Ver detalle</summary>
                <ul className="mt-2 flex flex-col gap-1">
                  {movimiento.productos.map((producto) => (
                    <li key={producto.nombre} className="flex justify-between gap-4">
                      <span>
                        {producto.cantidad} × {producto.nombre}
                      </span>
                      <span>{formatearPrecio(producto.subtotal)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <p className="mt-1 text-sm">{movimiento.descripcion}</p>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-historial">
      <h2 id="titulo-historial" className="font-serif text-2xl">
        Historial
      </h2>
      {contenido}
    </section>
  );
}
