"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useBorradorDeReenvio } from "@/hooks/useSolicitudes";
import { comoErrorDeApi } from "@/lib/errores";
import { FormularioSolicitud } from "./FormularioSolicitud";

export function ReenviarSolicitudPorRuta() {
  const { id } = useParams<{ id: string }>();
  return <ReenviarSolicitud id={id} />;
}

/** Reenviar una solicitud vencida: el formulario sale con los mismos datos, para revisarlos y enviarla de nuevo. */
export function ReenviarSolicitud({ id }: { id: string }) {
  const borrador = useBorradorDeReenvio(id);

  if (borrador.isPending) return <Cargando texto="Preparando tu solicitud…" />;

  if (borrador.isError) {
    const error = comoErrorDeApi(borrador.error);
    // Una solicitud que ya se reenvió, que no venció o que no existe no se arregla reintentando.
    const sinReintento = error.status === 404 || error.status === 409;
    return (
      <div className="flex flex-col items-center gap-4">
        <EstadoError
          mensajes={error.mensajes}
          alReintentar={sinReintento ? undefined : () => void borrador.refetch()}
        />
        <Link
          href="/mis-pedidos"
          className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 font-semibold bg-terracotta text-white hover:bg-terracotta-dark"
        >
          Ir a Mis Pedidos
        </Link>
      </div>
    );
  }

  return (
    <FormularioSolicitud
      tipoInicial={borrador.data.tipoPedido === "MesaDulce" ? "MesaDulce" : "Torta"}
      borrador={borrador.data}
    />
  );
}
