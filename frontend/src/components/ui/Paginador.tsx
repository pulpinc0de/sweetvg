import { Boton } from "./Boton";

interface Props {
  pagina: number;
  limite: number;
  total: number;
  alCambiar: (pagina: number) => void;
  deshabilitado?: boolean;
}

/** Anterior / Siguiente, con el rango que se está viendo. Las cuentas las informa el servidor. */
export function Paginador({ pagina, limite, total, alCambiar, deshabilitado }: Props) {
  if (total === 0) return null;
  const desde = (pagina - 1) * limite + 1;
  const hasta = Math.min(pagina * limite, total);
  const hayAnterior = pagina > 1;
  const haySiguiente = hasta < total;

  return (
    <nav aria-label="Paginación" className="flex items-center justify-between gap-3">
      <p className="text-sm text-ink-soft">
        Mostrando {desde}–{hasta} de {total}
      </p>
      <div className="flex gap-2">
        <Boton
          variante="secundario"
          disabled={!hayAnterior || deshabilitado}
          onClick={() => alCambiar(pagina - 1)}
        >
          Anterior
        </Boton>
        <Boton
          variante="secundario"
          disabled={!haySiguiente || deshabilitado}
          onClick={() => alCambiar(pagina + 1)}
        >
          Siguiente
        </Boton>
      </div>
    </nav>
  );
}
