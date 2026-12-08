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
  useDesactivarEmpleado,
  useEmpleado,
  useModificarEmpleado,
  useReactivarEmpleado,
} from "@/hooks/useEmpleados";
import { comoErrorDeApi } from "@/lib/errores";
import { comoTexto } from "@/lib/formularios";
import { formatearFecha, formatearMomento } from "@/lib/formatos";
import type { EmpleadoFicha } from "@/types/empleados";
import { FormularioEditarEmpleado } from "./FormulariosEmpleado";

type Accion = "desactivar" | "restablecer" | "reactivar";

const VOLVER = (
  <Link href="/panel/empleados" className="text-sm font-semibold text-terracotta-text hover:underline">
    ← Volver al listado
  </Link>
);

/** Lee el identificador de la dirección. Va aparte para poder envolverlo en `Suspense`. */
export function FichaPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <FichaEmpleado id={id} />;
}

export function FichaEmpleado({ id }: { id: string }) {
  const consulta = useEmpleado(id);
  const recienCreado = useSearchParams().get("alta") === "1";
  const [editando, setEditando] = useState(false);
  const [avisos, setAvisos] = useState<string[]>([]);

  if (consulta.isPending) return <Cargando texto="Cargando la ficha…" />;

  if (consulta.isError) {
    const error = comoErrorDeApi(consulta.error);
    if (error.status === 404) {
      return (
        <div className="flex flex-col gap-4">
          {VOLVER}
          <EstadoVacio
            titulo="No encontramos a este usuario"
            texto="Puede que se haya eliminado o que la dirección esté mal escrita."
          />
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-4">
        {VOLVER}
        <EstadoError
          mensajes={error.mensajes}
          alReintentar={error.status === 403 ? undefined : () => void consulta.refetch()}
        />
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
        <Insignia tono={activo ? "ok" : "apagado"}>{activo ? "Activo" : "Desactivado"}</Insignia>
      </header>

      {recienCreado && avisos.length === 0 && (
        <Alerta
          tono="exito"
          mensajes={[
            "La cuenta se creó. Comunicale la contraseña provisoria al empleado: se le va a pedir que la cambie en su primer ingreso.",
          ]}
        />
      )}
      <Alerta tono="exito" mensajes={avisos} />
      {ficha.debeCambiarContrasena && activo && (
        <Alerta tono="info">Todavía no cambió su contraseña provisoria.</Alerta>
      )}

      {editando ? (
        <FormularioEditarEmpleado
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
    </section>
  );
}

function DatosDeLaFicha({ ficha }: { ficha: EmpleadoFicha }) {
  const datos: [string, string][] = [
    ["Correo electrónico", comoTexto(ficha.email)],
    ["Rol", ficha.rol],
    ["Alta", formatearFecha(ficha.fechaAlta)],
    ["Último acceso", formatearMomento(ficha.ultimoAcceso, "Todavía no ingresó")],
  ];
  if (ficha.fechaBaja) datos.push(["Baja", formatearFecha(ficha.fechaBaja)]);

  return (
    <dl className="grid max-w-xl gap-x-6 gap-y-3 rounded-2xl border border-border bg-muted p-5 sm:grid-cols-[10rem_1fr]">
      {datos.map(([titulo, valor]) => (
        <div key={titulo} className="contents">
          <dt className="text-sm font-semibold text-ink-soft">{titulo}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

interface PropsAcciones {
  ficha: EmpleadoFicha;
  alEditar: () => void;
  alTerminarAccion: (mensaje: string) => void;
}

function Acciones({ ficha, alEditar, alTerminarAccion }: PropsAcciones) {
  const [abierta, setAbierta] = useState<Accion | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const desactivar = useDesactivarEmpleado(ficha.id);
  const reactivar = useReactivarEmpleado(ficha.id);
  const restablecer = useModificarEmpleado(ficha.id);
  const activo = ficha.estado === "Activo";
  const ocupado = desactivar.isPending || reactivar.isPending || restablecer.isPending;

  function cerrar() {
    setAbierta(null);
    setErrores([]);
  }

  function ejecutar(accion: Accion) {
    const opciones = {
      onError: (error: unknown) => setErrores(comoErrorDeApi(error).mensajes),
    };
    if (accion === "desactivar") {
      desactivar.mutate(undefined, {
        ...opciones,
        onSuccess: () => {
          cerrar();
          alTerminarAccion("La cuenta se desactivó. Su acceso se revocó de inmediato.");
        },
      });
    } else if (accion === "reactivar") {
      reactivar.mutate(undefined, {
        ...opciones,
        onSuccess: () => {
          cerrar();
          alTerminarAccion(
            `La cuenta se reactivó. Le enviamos una contraseña provisoria a ${comoTexto(ficha.email, "su correo")}.`,
          );
        },
      });
    } else {
      restablecer.mutate(
        { restablecerContrasena: true },
        {
          ...opciones,
          onSuccess: () => {
            cerrar();
            alTerminarAccion(
              `Listo. Le enviamos una contraseña provisoria a ${comoTexto(ficha.email, "su correo")}.`,
            );
          },
        },
      );
    }
  }

  const nombre = `${ficha.nombre} ${ficha.apellido}`;
  const correo = comoTexto(ficha.email, "su correo");
  const restriccionDeBaja = ficha.restricciones.desactivar;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <Boton variante="secundario" onClick={alEditar}>
          Editar datos
        </Boton>
        {activo && (
          <Boton variante="secundario" onClick={() => setAbierta("restablecer")}>
            Restablecer contraseña
          </Boton>
        )}
        {activo ? (
          <Boton
            variante="peligro"
            disabled={Boolean(restriccionDeBaja)}
            onClick={() => setAbierta("desactivar")}
          >
            Desactivar cuenta
          </Boton>
        ) : (
          <Boton disabled={Boolean(ficha.restricciones.reactivar)} onClick={() => setAbierta("reactivar")}>
            Reactivar cuenta
          </Boton>
        )}
      </div>
      {/* El servidor explica por qué una acción no está disponible. */}
      {activo && restriccionDeBaja && (
        <p className="max-w-xl text-sm text-ink-soft">{restriccionDeBaja}</p>
      )}

      <Dialogo
        abierto={abierta === "desactivar"}
        titulo={`¿Desactivar la cuenta de ${nombre}?`}
        alCerrar={cerrar}
        bloqueado={ocupado}
      >
        <p>
          Su acceso al sistema será revocado de forma inmediata y se cerrarán sus sesiones abiertas.
          Sus datos históricos se conservan y podés reactivar la cuenta más adelante.
        </p>
        <Alerta tono="error" mensajes={errores} />
        <PieDelDialogo
          textoConfirmar="Confirmar desactivación"
          peligro
          cargando={desactivar.isPending}
          alCancelar={cerrar}
          alConfirmar={() => ejecutar("desactivar")}
        />
      </Dialogo>

      <Dialogo
        abierto={abierta === "restablecer"}
        titulo="¿Restablecer la contraseña?"
        alCerrar={cerrar}
        bloqueado={ocupado}
      >
        <p>
          Se genera una contraseña provisoria y se envía por correo a <strong>{correo}</strong>. Se
          cierran sus sesiones abiertas y tendrá que cambiarla cuando ingrese.
        </p>
        <Alerta tono="error" mensajes={errores} />
        <PieDelDialogo
          textoConfirmar="Restablecer y enviar"
          cargando={restablecer.isPending}
          alCancelar={cerrar}
          alConfirmar={() => ejecutar("restablecer")}
        />
      </Dialogo>

      <Dialogo
        abierto={abierta === "reactivar"}
        titulo={`¿Reactivar la cuenta de ${nombre}?`}
        alCerrar={cerrar}
        bloqueado={ocupado}
      >
        <p>
          Recupera su acceso con el mismo rol. Se genera una contraseña provisoria nueva y se envía
          por correo a <strong>{correo}</strong>; la contraseña anterior deja de servir.
        </p>
        <Alerta tono="error" mensajes={errores} />
        <PieDelDialogo
          textoConfirmar="Reactivar cuenta"
          cargando={reactivar.isPending}
          alCancelar={cerrar}
          alConfirmar={() => ejecutar("reactivar")}
        />
      </Dialogo>
    </div>
  );
}

function PieDelDialogo(props: {
  textoConfirmar: string;
  peligro?: boolean;
  cargando: boolean;
  alCancelar: () => void;
  alConfirmar: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-3">
      <Boton variante="secundario" onClick={props.alCancelar} disabled={props.cargando}>
        Cancelar
      </Boton>
      <Boton
        variante={props.peligro ? "peligro" : "primario"}
        cargando={props.cargando}
        onClick={props.alConfirmar}
      >
        {props.textoConfirmar}
      </Boton>
    </div>
  );
}
