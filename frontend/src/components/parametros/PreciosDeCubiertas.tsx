"use client";

import { useState } from "react";
import { leerCantidad } from "@/components/insumos/cantidades";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoTexto } from "@/components/ui/Campo";
import { ConfirmarAccion, ResumenDeCambios } from "@/components/ui/ConfirmarAccion";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import {
  type PrecioDeCubierta,
  useCambiarPrecioDeCubierta,
  usePreciosDeCubiertas,
} from "@/hooks/useProductos";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";

/**
 * Precio por kilo de las cubiertas de la torta personalizada. Con él se calcula el precio base de
 * cada torta (peso total por el precio del kilo de la cubierta elegida).
 */
export function PreciosDeCubiertas() {
  const consulta = usePreciosDeCubiertas();

  let contenido;
  if (consulta.isPending) {
    contenido = <Cargando texto="Cargando los precios de las cubiertas…" />;
  } else if (consulta.isError) {
    contenido = (
      <EstadoError
        mensajes={comoErrorDeApi(consulta.error).mensajes}
        alReintentar={() => void consulta.refetch()}
      />
    );
  } else {
    contenido = (
      <ul className="flex flex-col gap-4">
        {consulta.data.map((precio) => (
          <FilaDeCubierta key={precio.cubierta} precio={precio} />
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby="titulo-cubiertas" className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 id="titulo-cubiertas" className="font-serif text-2xl">
          Precio por kilo de las cubiertas
        </h2>
        <p className="text-ink-soft">
          Se usa para calcular el precio de las tortas personalizadas: peso total por el precio del kilo de la
          cubierta. Cada cambio queda en el historial de precios.
        </p>
      </header>
      {contenido}
    </section>
  );
}

function FilaDeCubierta({ precio }: { precio: PrecioDeCubierta }) {
  const cambiar = useCambiarPrecioDeCubierta();
  const [texto, setTexto] = useState(
    precio.precioPorKilo === null ? "" : String(precio.precioPorKilo).replace(".", ","),
  );
  const [error, setError] = useState<string | undefined>();
  const [guardado, setGuardado] = useState(false);
  const [porGuardar, setPorGuardar] = useState<number | null>(null);

  if (precio.precioPorKilo === null) {
    return (
      <li>
        <Alerta
          tono="info"
          mensajes={[`La cubierta de ${precio.etiqueta.toLowerCase()} no está cargada en el catálogo.`]}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-end gap-3 rounded-2xl border border-border p-4">
      <div className="min-w-48 flex-1">
        <CampoTexto
          etiqueta={`${precio.etiqueta} ($ por kilo)`}
          inputMode="decimal"
          value={texto}
          error={error}
          ayuda={`Precio actual: ${formatearPrecio(precio.precioPorKilo)}`}
          onChange={(evento) => {
            setTexto(evento.target.value);
            setGuardado(false);
          }}
        />
      </div>
      <Boton
        cargando={cambiar.isPending}
        onClick={() => {
          const valor = leerCantidad(texto);
          if (valor === undefined || Number.isNaN(valor) || valor <= 0) {
            setError("Ingresá un precio mayor a cero.");
            return;
          }
          setError(undefined);
          setPorGuardar(valor);
        }}
      >
        Guardar
      </Boton>
      {guardado && <p className="w-full text-sm font-semibold text-ok">El precio se guardó.</p>}
      <ConfirmarAccion
        abierto={porGuardar !== null}
        titulo={`¿Cambiar el precio de la cubierta de ${precio.etiqueta.toLowerCase()}?`}
        textoConfirmar="Sí, cambiar precio"
        cargando={cambiar.isPending}
        alConfirmar={() =>
          porGuardar !== null &&
          cambiar.mutate(
            { cubierta: precio.cubierta, precioPorKilo: porGuardar },
            {
              onSuccess: () => {
                setPorGuardar(null);
                setGuardado(true);
              },
              onError: (e) => {
                setPorGuardar(null);
                const errorDeApi = comoErrorDeApi(e);
                setError(errorDeApi.errores.precioPorKilo?.[0] ?? errorDeApi.mensajes[0]);
              },
            },
          )
        }
        alCancelar={() => setPorGuardar(null)}
      >
        {porGuardar !== null && (
          <>
            <ResumenDeCambios
              filas={[["Precio por kilo", formatearPrecio(precio.precioPorKilo), formatearPrecio(porGuardar)]]}
            />
            <p className="text-sm text-ink-soft">
              Vale para las tortas que se pidan desde ahora: las ya pedidas conservan su precio.
            </p>
          </>
        )}
      </ConfirmarAccion>
    </li>
  );
}
