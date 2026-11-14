"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { useCerrarSesion } from "@/hooks/useSesion";
import { RUTAS } from "@/lib/rutas";

/** Cerrar sesión, con confirmación. Siempre vuelve al inicio de la tienda. */
export function BotonCerrarSesion({ variante = "secundario" }: { variante?: "secundario" | "texto" }) {
  const router = useRouter();
  const cerrarSesion = useCerrarSesion();
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <Boton variante={variante} onClick={() => setAbierto(true)}>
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
          <Boton
            cargando={cerrarSesion.isPending}
            onClick={() =>
              cerrarSesion.mutate(undefined, { onSettled: () => router.replace(RUTAS.tienda.inicio) })
            }
          >
            Cerrar sesión
          </Boton>
        </div>
      </Dialogo>
    </>
  );
}
