"use client";

import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoTexto } from "@/components/ui/Campo";
import { CampoFechaHora } from "@/components/ui/CampoFechaHora";
import { ConfirmarAccion, ResumenDeDatos } from "@/components/ui/ConfirmarAccion";
import { Dialogo } from "@/components/ui/Dialogo";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { Insignia } from "@/components/ui/Insignia";
import {
  useEliminarPeriodo,
  usePeriodosNoLaborables,
  useRegistrarPeriodo,
} from "@/hooks/usePeriodosNoLaborables";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearFecha, formatearMomento } from "@/lib/formatos";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type { DatosPeriodo, PeriodoNoLaborable, PeriodoRegistrado } from "@/types/periodos";

/**
 * Registrar Período No Laborable: las fechas cargadas quedan bloqueadas para retirar compras y
 * pedidos. Al guardar, se listan los pedidos activos que caen dentro, para hablar con cada cliente.
 */
export function PeriodosNoLaborables() {
  const [registrado, setRegistrado] = useState<PeriodoRegistrado | null>(null);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Días no laborables</h1>
        <p className="text-ink-soft">
          Vacaciones, feriados o días en que el local no abre. En esas fechas no se pueden elegir retiros en
          la tienda ni en los pedidos presenciales. La tienda muestra un aviso desde 15 días antes de que
          empiece cada período.
        </p>
      </header>
      <FormularioPeriodo alRegistrar={setRegistrado} />
      {registrado && <ResultadoDelRegistro registrado={registrado} />}
      <ListadoDePeriodos />
    </div>
  );
}

function FormularioPeriodo({ alRegistrar }: { alRegistrar: (registrado: PeriodoRegistrado) => void }) {
  const registrar = useRegistrarPeriodo();
  const [generales, setGenerales] = useState<string[]>([]);
  const formulario = useForm<DatosPeriodo>({ defaultValues: { fechaDesde: "", fechaHasta: "", motivo: "" } });
  const {
    register,
    control,
    formState: { errors },
  } = formulario;
  const obligatorio = (texto: string) => (texto.trim() === "" ? "Este dato es obligatorio." : true);
  const [porGuardar, setPorGuardar] = useState<DatosPeriodo | null>(null);

  function guardar(datos: DatosPeriodo) {
    registrar.mutate(
      { ...datos, motivo: datos.motivo.trim() },
      {
        onSuccess: (registrado) => {
          setPorGuardar(null);
          formulario.reset();
          alRegistrar(registrado);
        },
        onError: (error) => {
          setPorGuardar(null);
          setGenerales(aplicarErroresDelServidor(error, formulario.setError, ["fechaDesde", "fechaHasta", "motivo"]));
        },
      },
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4 rounded-2xl border border-border p-5"
      onSubmit={formulario.handleSubmit((datos) => {
        setGenerales([]);
        setPorGuardar(datos);
      })}
    >
      <h2 className="font-serif text-2xl">Agregar período</h2>
      <Alerta tono="error" mensajes={generales} />
      <div className="grid gap-4 md:grid-cols-[12rem_12rem_1fr]">
        <Controller
          control={control}
          name="fechaDesde"
          rules={{ validate: obligatorio }}
          render={({ field }) => (
            <CampoFechaHora
              etiqueta="Desde"
              required
              error={errors.fechaDesde?.message}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        <Controller
          control={control}
          name="fechaHasta"
          rules={{ validate: obligatorio }}
          render={({ field }) => (
            <CampoFechaHora
              etiqueta="Hasta (incluido)"
              required
              error={errors.fechaHasta?.message}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        <CampoTexto
          etiqueta="Motivo"
          placeholder="Por ejemplo, Vacaciones de invierno"
          autoComplete="off"
          required
          maxLength={255}
          error={errors.motivo?.message}
          {...register("motivo", { validate: obligatorio })}
        />
      </div>
      <div>
        <Boton type="submit" cargando={registrar.isPending}>
          Guardar período
        </Boton>
      </div>
      <ConfirmarAccion
        abierto={porGuardar !== null}
        titulo="¿Guardar el período no laborable?"
        textoConfirmar="Sí, guardar período"
        cargando={registrar.isPending}
        alConfirmar={() => porGuardar && guardar(porGuardar)}
        alCancelar={() => setPorGuardar(null)}
      >
        {porGuardar && (
          <>
            <ResumenDeDatos
              filas={[
                ["Desde", formatearFecha(porGuardar.fechaDesde)],
                ["Hasta (incluido)", formatearFecha(porGuardar.fechaHasta)],
                ["Motivo", porGuardar.motivo.trim()],
              ]}
            />
            <p className="text-sm text-ink-soft">
              En esas fechas no se van a poder elegir retiros. Si hay pedidos activos dentro del período, te los
              mostramos para que hables con cada cliente.
            </p>
          </>
        )}
      </ConfirmarAccion>
    </form>
  );
}

/** Lo que dejó el registro: los pedidos activos que hay que resolver con cada cliente. */
function ResultadoDelRegistro({ registrado }: { registrado: PeriodoRegistrado }) {
  const { periodo, pedidosAfectados } = registrado;
  const rango = `del ${formatearFecha(periodo.fechaDesde)} al ${formatearFecha(periodo.fechaHasta)}`;

  if (pedidosAfectados.length === 0) {
    return (
      <Alerta
        tono="exito"
        mensajes={[`El período ${rango} se guardó. No hay pedidos afectados por este período.`]}
      />
    );
  }
  return (
    <section aria-labelledby="titulo-afectados" className="flex flex-col gap-3">
      <Alerta tono="exito" mensajes={[`El período ${rango} se guardó.`]} />
      <h2 id="titulo-afectados" className="font-serif text-2xl">
        Pedidos afectados
      </h2>
      <Alerta
        tono="error"
        mensajes={[
          pedidosAfectados.length === 1
            ? "1 pedido activo se retira dentro del período. Comunicate con el cliente para reprogramarlo."
            : `${pedidosAfectados.length} pedidos activos se retiran dentro del período. Comunicate con cada cliente para reprogramarlos.`,
        ]}
      />
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted text-ink-soft">
            <tr>
              <th className="px-4 py-3 font-semibold">Pedido</th>
              <th className="px-4 py-3 font-semibold">Cliente</th>
              <th className="px-4 py-3 font-semibold">Contacto</th>
              <th className="px-4 py-3 font-semibold">Retiro</th>
              <th className="px-4 py-3 font-semibold">Estado</th>
            </tr>
          </thead>
          <tbody>
            {pedidosAfectados.map((pedido) => (
              <tr key={pedido.id} className="border-t border-border">
                <td className="px-4 py-3">
                  <Link
                    href={`/panel/pedidos/${pedido.id}`}
                    className="font-semibold text-terracotta underline"
                  >
                    N° {pedido.numeroPedido}
                  </Link>
                  <span className="block text-ink-soft">{pedido.tipoPedido}</span>
                </td>
                <td className="px-4 py-3">{pedido.cliente}</td>
                <td className="px-4 py-3">
                  {[pedido.telefono, pedido.email].filter(Boolean).join(" · ") || "Sin datos de contacto"}
                </td>
                <td className="px-4 py-3">{formatearMomento(pedido.fechaEntregaComprometida)}</td>
                <td className="px-4 py-3">{pedido.estado}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ListadoDePeriodos() {
  const consulta = usePeriodosNoLaborables();

  if (consulta.isPending) return <Cargando texto="Cargando los períodos…" />;
  if (consulta.isError) {
    return (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  }
  if (consulta.data.length === 0) {
    return (
      <EstadoVacio
        titulo="No hay días no laborables cargados"
        texto="Cuando cargues uno, sus fechas quedan bloqueadas para retirar compras y pedidos."
      />
    );
  }
  const vigentes = consulta.data.filter((p) => !p.terminado).reverse();
  const anteriores = consulta.data.filter((p) => p.terminado);
  return (
    <div className="flex flex-col gap-6">
      <GrupoDePeriodos titulo="Próximos y en curso" periodos={vigentes} vacio="No hay períodos por venir." />
      {anteriores.length > 0 && <GrupoDePeriodos titulo="Anteriores" periodos={anteriores} vacio="" />}
    </div>
  );
}

function GrupoDePeriodos({
  titulo,
  periodos,
  vacio,
}: {
  titulo: string;
  periodos: PeriodoNoLaborable[];
  vacio: string;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-serif text-2xl">{titulo}</h2>
      {periodos.length === 0 ? (
        <p className="text-ink-soft">{vacio}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {periodos.map((periodo) => (
            <FilaDePeriodo key={periodo.id} periodo={periodo} />
          ))}
        </ul>
      )}
    </section>
  );
}

function FilaDePeriodo({ periodo }: { periodo: PeriodoNoLaborable }) {
  const eliminar = useEliminarPeriodo();
  const [confirmando, setConfirmando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const rango =
    periodo.fechaDesde === periodo.fechaHasta
      ? formatearFecha(periodo.fechaDesde)
      : `${formatearFecha(periodo.fechaDesde)} al ${formatearFecha(periodo.fechaHasta)}`;

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-4">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{rango}</span>
        <span className="text-sm text-ink-soft">{periodo.motivo}</span>
      </div>
      {periodo.terminado ? (
        <Insignia tono="apagado">Terminado</Insignia>
      ) : periodo.restriccionEliminar ? (
        <Insignia tono="aviso">En curso</Insignia>
      ) : (
        <Boton variante="secundario" onClick={() => setConfirmando(true)}>
          Eliminar
        </Boton>
      )}
      <Dialogo
        abierto={confirmando}
        titulo={`¿Eliminar el período ${rango}?`}
        alCerrar={() => setConfirmando(false)}
        bloqueado={eliminar.isPending}
      >
        <p>Esas fechas vuelven a estar disponibles para retirar compras y pedidos.</p>
        <Alerta tono="error" mensajes={errores} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={() => setConfirmando(false)} disabled={eliminar.isPending}>
            Cancelar
          </Boton>
          <Boton
            cargando={eliminar.isPending}
            onClick={() => {
              setErrores([]);
              eliminar.mutate(periodo.id, {
                onSuccess: () => setConfirmando(false),
                onError: (error) => setErrores(comoErrorDeApi(error).mensajes),
              });
            }}
          >
            Eliminar
          </Boton>
        </div>
      </Dialogo>
    </li>
  );
}
