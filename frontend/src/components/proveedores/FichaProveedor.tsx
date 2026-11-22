"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import { useDarDeBajaProveedor, useProveedor, useReactivarProveedor } from "@/hooks/useProveedores";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { comoTexto } from "@/lib/formularios";
import type { ProveedorFicha } from "@/types/inventario";
import { FormularioProveedor } from "./FormularioProveedor";

const VOLVER = (
  <Link href="/panel/proveedores" className="text-sm font-semibold text-terracotta-text hover:underline">
    ← Volver a proveedores
  </Link>
);

/** Lee el identificador de la dirección. Va aparte para poder envolverlo en `Suspense`. */
export function FichaProveedorPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <FichaProveedor id={id} />;
}

export function FichaProveedor({ id }: { id: string }) {
  const consulta = useProveedor(id);
  const recienCreado = useSearchParams().get("alta") === "1";
  const [editando, setEditando] = useState(false);
  const [avisos, setAvisos] = useState<string[]>([]);
  // Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos.
  const esAdministrador = useSesion().data?.rol === "Administrador";

  if (consulta.isPending) return <Cargando texto="Cargando la ficha…" />;

  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    return (
      <div className="flex flex-col gap-4">
        {VOLVER}
        {error.status === 404 ? (
          <EstadoVacio
            titulo="No encontramos a este proveedor"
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

  return (
    <section className="flex flex-col gap-6">
      {VOLVER}
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl">{ficha.nombre}</h1>
        <Insignia tono={ficha.activo ? "ok" : "apagado"}>{ficha.activo ? "Activo" : "Dado de baja"}</Insignia>
      </header>

      {recienCreado && avisos.length === 0 && (
        <Alerta tono="exito" mensajes={["El proveedor se registró."]} />
      )}
      <Alerta tono="exito" mensajes={avisos} />

      {editando ? (
        <FormularioProveedor
          ficha={ficha}
          alCancelar={() => setEditando(false)}
          alGuardar={() => {
            setEditando(false);
            setAvisos(["Los cambios se guardaron."]);
          }}
        />
      ) : (
        <>
          <DatosDelProveedor ficha={ficha} />
          {esAdministrador && (
            <Acciones
              ficha={ficha}
              alEditar={() => {
                setAvisos([]);
                setEditando(true);
              }}
              alTerminar={(mensaje) => setAvisos([mensaje])}
            />
          )}
        </>
      )}

      <InsumosQueProvee ficha={ficha} />
      <CalificacionDelProveedor ficha={ficha} />
    </section>
  );
}

function DatosDelProveedor({ ficha }: { ficha: ProveedorFicha }) {
  const datos: [string, string][] = [
    ["Persona de contacto", comoTexto(ficha.contacto)],
    ["Correo electrónico", ficha.email],
    ["Teléfono", ficha.telefono],
    ["Observaciones", comoTexto(ficha.observaciones, "Sin observaciones")],
  ];
  return (
    <dl className="grid max-w-2xl gap-x-6 gap-y-3 rounded-xl border border-line bg-paper p-5 sm:grid-cols-[11rem_1fr]">
      {datos.map(([titulo, valor]) => (
        <div key={titulo} className="contents">
          <dt className="text-sm font-semibold text-ink-soft">{titulo}</dt>
          <dd className="whitespace-pre-line break-words">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function Acciones({
  ficha,
  alEditar,
  alTerminar,
}: {
  ficha: ProveedorFicha;
  alEditar: () => void;
  alTerminar: (mensaje: string) => void;
}) {
  const [abierta, setAbierta] = useState<"baja" | "reactivar" | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const baja = useDarDeBajaProveedor(ficha.id);
  const reactivar = useReactivarProveedor(ficha.id);
  const ocupado = baja.isPending || reactivar.isPending;
  const { modificar, darDeBaja } = ficha.restricciones;

  function cerrar() {
    setAbierta(null);
    setErrores([]);
  }

  const opciones = (mensaje: string) => ({
    onError: (error: unknown) => setErrores(comoErrorDeApi(error).mensajes),
    onSuccess: () => {
      cerrar();
      alTerminar(mensaje);
    },
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {ficha.activo ? (
          <>
            <Boton variante="secundario" disabled={Boolean(modificar)} onClick={alEditar}>
              Editar proveedor
            </Boton>
            <Boton variante="peligro" disabled={Boolean(darDeBaja)} onClick={() => setAbierta("baja")}>
              Dar de baja proveedor
            </Boton>
          </>
        ) : (
          <Boton onClick={() => setAbierta("reactivar")}>Reactivar proveedor</Boton>
        )}
      </div>
      {/* El servidor explica por qué una acción no está disponible. */}
      {ficha.activo && darDeBaja && <p className="max-w-xl text-sm text-ink-soft">{darDeBaja}</p>}

      <Dialogo
        abierto={abierta === "baja"}
        titulo={`¿Dar de baja a ${ficha.nombre}?`}
        alCerrar={cerrar}
        bloqueado={ocupado}
      >
        <p>
          No se va a poder elegir como proveedor de un insumo ni va a recibir solicitudes de cotización. Sus
          datos y su historial se conservan, y podés reactivarlo más adelante.
        </p>
        <Alerta tono="error" mensajes={errores} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar} disabled={ocupado}>
            Cancelar
          </Boton>
          <Boton
            variante="peligro"
            cargando={baja.isPending}
            onClick={() => baja.mutate(undefined, opciones("El proveedor se dio de baja."))}
          >
            Confirmar baja
          </Boton>
        </div>
      </Dialogo>

      <Dialogo
        abierto={abierta === "reactivar"}
        titulo={`¿Reactivar a ${ficha.nombre}?`}
        alCerrar={cerrar}
        bloqueado={ocupado}
      >
        <p>Vuelve a poder elegirse como proveedor de los insumos y a recibir solicitudes de cotización.</p>
        <Alerta tono="error" mensajes={errores} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar} disabled={ocupado}>
            Cancelar
          </Boton>
          <Boton
            cargando={reactivar.isPending}
            onClick={() => reactivar.mutate(undefined, opciones("El proveedor se reactivó."))}
          >
            Reactivar proveedor
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}

/** Un promedio de 1 a 3 en palabras: más cerca de Bajo, Medio o Alto. */
function nivelDe(promedio: number): string {
  if (promedio < 1.5) return "Bajo";
  if (promedio < 2.5) return "Medio";
  return "Alto";
}

const conComa = (numero: number) => numero.toLocaleString("es-AR", { maximumFractionDigits: 2 });

/** El promedio de las calificaciones de sus encargos: despacho, precio y calidad, y el general. */
function CalificacionDelProveedor({ ficha }: { ficha: ProveedorFicha }) {
  const calificacion = ficha.calificacion;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-calificacion">
      <h2 id="titulo-calificacion" className="font-serif text-2xl">
        Calificación
      </h2>
      {!calificacion ? (
        <p className="text-ink-soft">
          Todavía no tiene encargos calificados. Se califica cada encargo desde Cotizaciones.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <p>
            Promedio general: <strong>{nivelDe(calificacion.general)}</strong> ({conComa(calificacion.general)} de 3),
            de {calificacion.cantidad} {calificacion.cantidad === 1 ? "encargo calificado" : "encargos calificados"}.
          </p>
          <dl className="grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            {(
              [
                ["Velocidad de despacho", calificacion.despacho],
                ["Precio", calificacion.precio],
                ["Calidad", calificacion.calidad],
              ] as const
            ).map(([criterio, valor]) => (
              <div key={criterio} className="contents">
                <dt className="text-ink-soft">{criterio}</dt>
                <dd>
                  {nivelDe(valor)} ({conComa(valor)})
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}

function InsumosQueProvee({ ficha }: { ficha: ProveedorFicha }) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-insumos">
      <h2 id="titulo-insumos" className="font-serif text-2xl">
        Insumos que provee
      </h2>
      {ficha.insumos.length === 0 ? (
        <p className="text-ink-soft">Todavía no se lo eligió como proveedor de ningún insumo.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {ficha.insumos.map((insumo) => (
            <li key={insumo.id} className="flex flex-wrap items-center gap-3">
              <Link
                href={`/panel/insumos/${insumo.id}`}
                className="font-semibold text-terracotta-text hover:underline"
              >
                {insumo.nombre}
              </Link>
              {!insumo.activo && <Insignia tono="apagado">Dado de baja</Insignia>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
