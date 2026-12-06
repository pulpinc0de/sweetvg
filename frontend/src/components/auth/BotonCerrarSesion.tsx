"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { useCerrarSesion } from "@/hooks/useSesion";

/** Cerrar sesión, con confirmación. Siempre vuelve al inicio de la tienda. */
export function BotonCerrarSesion({
  variante = "secundario",
  conIcono = false,
}: {
  variante?: "secundario" | "texto" | "discreto";
  conIcono?: boolean;
}) {
  const cerrarSesion = useCerrarSesion();
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <Boton variante={variante} onClick={() => setAbierto(true)}>
        {conIcono && <LogOut aria-hidden="true" className="size-5" />}
        Cerrar sesión
      </Boton>
      <Dialogo
        abierto={abierto}
        titulo="¿Querés cerrar sesión?"
        alCerrar={() => setAbierto(false)}
        bloqueado={cerrarSesion.isPending}
      >
        <p>
          Vas a volver al inicio de la tienda. Para seguir usando tu cuenta vas a tener que ingresar de nuevo.
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={() => setAbierto(false)} disabled={cerrarSesion.isPending}>
            Cancelar
          </Boton>
          <Boton cargando={!cerrarSesion.isIdle} onClick={() => cerrarSesion.mutate()}>
            Cerrar sesión
          </Boton>
        </div>
      </Dialogo>
    </>
  );
}
