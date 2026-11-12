"use client";

import { useState } from "react";
import { DialogoDeCobro } from "@/components/pedidos-presenciales/DialogoDeCobro";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { useAvanzarPedido } from "@/hooks/usePedidos";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type { EstadoPedido, SiguienteEstado } from "@/types/pedidos";

interface Props {
  pedido: {
    id: string;
    numero: number;
    estado: EstadoPedido;
    siguienteEstado: SiguienteEstado | null;
    saldoPendiente: number;
  };
  alAvanzar?: (mensaje: string) => void;
}

const PREGUNTAS: Partial<Record<EstadoPedido, (numero: number) => { titulo: string; texto: string }>> = {
  EnProduccion: (numero) => ({
    titulo: `¿Iniciar la producción del pedido N° ${numero}?`,
    texto: "Desde ahora el pedido ya no se puede cancelar.",
  }),
  ListoParaEntrega: (numero) => ({
    titulo: `¿Marcar el pedido N° ${numero} como listo para retirar?`,
    texto: "Queda en las entregas pendientes.",
  }),
  Entregado: (numero) => ({
    titulo: `¿Confirmar que se entregó el pedido N° ${numero}?`,
    texto: "El pedido sale de la agenda y queda en el historial del cliente.",
  }),
};

const AVISOS: Partial<Record<EstadoPedido, string>> = {
  EnProduccion: "El pedido entró en producción.",
  ListoParaEntrega: "El pedido está listo para retirar.",
  Entregado: "El pedido se entregó.",
};

/**
 * Gestionar Estado de Producción del Pedido: el próximo paso que informa el servidor, con
 * confirmación. Para entregar un pedido con saldo, primero se registra el cobro del saldo.
 */
export function BotonAvanzar({ pedido, alAvanzar }: Props) {
  const avanzar = useAvanzarPedido(pedido.id);
  const [paso, setPaso] = useState<"nada" | "cobro" | "confirmar">("nada");
  const [cobrado, setCobrado] = useState(false);
  const siguiente = pedido.siguienteEstado;
  if (!siguiente) return null;

  const pregunta = PREGUNTAS[siguiente.estado]?.(pedido.numero);
  // Mostrar el cobro antes de entregar es comodidad: el servidor igual exige el pago completo.
  const faltaCobrar = siguiente.estado === "Entregado" && pedido.saldoPendiente > 0 && !cobrado;
  const error = avanzar.error ? comoErrorDeApi(avanzar.error) : null;

  function cerrar() {
    avanzar.reset();
    setPaso("nada");
  }

  return (
    <>
      <Boton onClick={() => setPaso(faltaCobrar ? "cobro" : "confirmar")}>{siguiente.accion}</Boton>

      <DialogoDeCobro
        pedidoId={pedido.id}
        abierto={paso === "cobro"}
        alCobrar={() => setCobrado(true)}
        alCerrar={() => setPaso(cobrado ? "confirmar" : "nada")}
      />

      <Dialogo
        abierto={paso === "confirmar"}
        titulo={pregunta?.titulo ?? siguiente.accion}
        alCerrar={cerrar}
        bloqueado={avanzar.isPending}
      >
        {pregunta && <p>{pregunta.texto}</p>}
        {faltaCobrar && (
          <Alerta tono="info">Queda un saldo de {formatearPrecio(pedido.saldoPendiente)} por cobrar.</Alerta>
        )}
        <Alerta tono="error" mensajes={error?.mensajes ?? []} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar} disabled={avanzar.isPending}>
            Volver
          </Boton>
          <Boton
            cargando={avanzar.isPending}
            onClick={() =>
              avanzar.mutate(pedido.estado, {
                onSuccess: () => {
                  cerrar();
                  setCobrado(false);
                  alAvanzar?.(AVISOS[siguiente.estado] ?? "Listo.");
                },
              })
            }
          >
            {siguiente.accion}
          </Boton>
        </div>
      </Dialogo>
    </>
  );
}
