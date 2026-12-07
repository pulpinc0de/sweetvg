import { cn } from "@/lib/utils";

/** Gráficos simples que comparten los reportes. Los números llegan calculados del servidor. */

export interface Barra {
  clave: string;
  etiqueta: string;
  /** Lo que se dibuja; el largo es relativo a la barra más grande. */
  valor: number;
  /** El valor como se lee. */
  texto: string;
}

const largoRelativo = (valor: number, maximo: number) => `${(Math.abs(valor) / maximo) * 100}%`;

/** Barras acostadas: nombre, barra y valor. Un valor negativo va en rojo. */
export function BarrasHorizontales({ barras, nombre }: { barras: Barra[]; nombre: string }) {
  const maximo = Math.max(...barras.map((b) => Math.abs(b.valor)), 1);
  return (
    <ul aria-label={nombre} className="flex flex-col gap-3">
      {barras.map((barra) => (
        <li key={barra.clave} className="flex flex-col gap-1">
          <span className="flex justify-between gap-3 text-sm">
            <span>{barra.etiqueta}</span>
            <span className="font-semibold">{barra.texto}</span>
          </span>
          <Largo ancho={largoRelativo(barra.valor, maximo)} negativo={barra.valor < 0} />
        </li>
      ))}
    </ul>
  );
}

/** Una sola barra, para acompañar un dato que ya está escrito. */
export function Largo({ ancho, negativo = false }: { ancho: string; negativo?: boolean }) {
  return (
    <span aria-hidden="true" className="block h-2.5 overflow-hidden rounded-sm bg-muted">
      <span
        className={cn("se-extiende block h-full rounded-r-sm", negativo ? "bg-error" : "bg-primary")}
        style={{ width: ancho }}
      />
    </span>
  );
}
