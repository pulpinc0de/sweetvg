"use client";

import { format, isValid, parse } from "date-fns";
import { CalendarIcon, ClockIcon } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { es } from "react-day-picker/locale";
import { Button } from "@/components/primitivos/button";
import { Calendar } from "@/components/primitivos/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/primitivos/popover";
import { ScrollArea, ScrollBar } from "@/components/primitivos/scroll-area";
import { Envoltura, describirPor } from "@/components/ui/Campo";
import { useContenedorDeDialogo } from "@/hooks/useContenedorDeDialogo";
import { cn } from "@/lib/utils";

/**
 * Qué se elige:
 * - `fecha`: solo el calendario. El valor es `AAAA-MM-DD`.
 * - `hora`: solo las horas y los minutos (24 h). El valor es `HH:mm`.
 * - `fechaHora`: las dos cosas. El valor es `AAAA-MM-DDTHH:mm`.
 * Sin elegir nada, el valor es un texto vacío. Es el mismo formato que usan el servidor y los formularios.
 */
export type ModoFechaHora = "fecha" | "hora" | "fechaHora";

const FORMATO_FECHA = "yyyy-MM-dd";
const ANIO_INICIAL = 2020;
const ANIOS_HACIA_ADELANTE = 10;
const HORAS = Array.from({ length: 24 }, (_, hora) => hora);

const MARCADOR: Record<ModoFechaHora, string> = {
  fecha: "dd/mm/aaaa",
  hora: "hh:mm",
  fechaHora: "dd/mm/aaaa hh:mm",
};

interface Partes {
  fecha: Date | undefined;
  hora: number | undefined;
  minutos: number | undefined;
}

function separar(valor: string): Partes {
  const coincidencia = /^(\d{4}-\d{2}-\d{2})?T?(?:(\d{2}):(\d{2}))?$/.exec(valor);
  if (!coincidencia) return { fecha: undefined, hora: undefined, minutos: undefined };
  const [, textoFecha, hora, minutos] = coincidencia;
  const fecha = textoFecha ? parse(textoFecha, FORMATO_FECHA, new Date()) : undefined;
  return {
    fecha: fecha && isValid(fecha) ? fecha : undefined,
    hora: hora === undefined ? undefined : Number(hora),
    minutos: minutos === undefined ? undefined : Number(minutos),
  };
}

function dosCifras(numero: number): string {
  return String(numero).padStart(2, "0");
}

function componer(modo: ModoFechaHora, fecha: Date | undefined, hora: number, minutos: number): string {
  const textoHora = `${dosCifras(hora)}:${dosCifras(minutos)}`;
  if (modo === "hora") return textoHora;
  const textoFecha = format(fecha ?? new Date(), FORMATO_FECHA);
  return modo === "fecha" ? textoFecha : `${textoFecha}T${textoHora}`;
}

/** Lo que se ve en el campo: la fecha como día/mes/año (a la argentina) y la hora en 24 h. */
function mostrar(modo: ModoFechaHora, { fecha, hora, minutos }: Partes): string {
  const textoFecha = fecha ? format(fecha, "dd/MM/yyyy") : "";
  const textoHora = hora === undefined || minutos === undefined ? "" : `${dosCifras(hora)}:${dosCifras(minutos)}`;
  if (modo === "fecha") return textoFecha;
  if (modo === "hora") return textoHora;
  return textoFecha && textoHora ? `${textoFecha} ${textoHora}` : "";
}

interface Props {
  etiqueta: string;
  modo?: ModoFechaHora;
  /** El valor en el formato de cada modo (ver `ModoFechaHora`), o un texto vacío si no hay nada elegido. */
  value: string;
  onChange: (valor: string) => void;
  error?: string;
  ayuda?: string;
  required?: boolean;
  /** Si se ofrece "Borrar" para dejar el campo vacío. Por defecto, solo cuando no es obligatorio. */
  permiteBorrar?: boolean;
  disabled?: boolean;
  /** De cuántos en cuántos minutos se puede elegir (por defecto, de 5 en 5). */
  pasoMinutos?: number;
}

/**
 * Campo para elegir una fecha, una hora o las dos: un botón que abre el calendario y las columnas de
 * horas y minutos. Reemplaza a los campos nativos del navegador, que se ven distinto en cada uno.
 */
export function CampoFechaHora({
  etiqueta,
  modo = "fecha",
  value,
  onChange,
  error,
  ayuda,
  required,
  permiteBorrar = !required,
  disabled,
  pasoMinutos = 5,
}: Props) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const { referencia, contenedor, alAbrir } = useContenedorDeDialogo<HTMLButtonElement>();
  const partes = separar(value);
  const texto = mostrar(modo, partes);
  const conFecha = modo !== "hora";
  const conHora = modo !== "fecha";
  const minutosPosibles = Array.from({ length: Math.ceil(60 / pasoMinutos) }, (_, i) => i * pasoMinutos);
  const Icono = modo === "hora" ? ClockIcon : CalendarIcon;

  function elegirDia(dia: Date) {
    onChange(componer(modo, dia, partes.hora ?? 0, partes.minutos ?? 0));
    if (!conHora) setAbierto(false);
  }

  function elegirHora(hora: number) {
    onChange(componer(modo, partes.fecha, hora, partes.minutos ?? 0));
  }

  function elegirMinutos(minutos: number) {
    onChange(componer(modo, partes.fecha, partes.hora ?? 0, minutos));
  }

  function borrar() {
    onChange("");
    setAbierto(false);
  }

  const conBorrar = texto !== "" && permiteBorrar;
  const hayPie = conHora || conBorrar;
  const hoy = new Date();
  const anioDelValor = partes.fecha?.getFullYear() ?? hoy.getFullYear();

  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} obligatorio={required}>
      <Popover
        open={abierto}
        onOpenChange={(abrir) => {
          if (abrir) alAbrir();
          setAbierto(abrir);
        }}
      >
        <PopoverTrigger asChild>
          <button
            ref={referencia}
            id={id}
            type="button"
            disabled={disabled}
            aria-label={texto ? `${etiqueta}: ${texto}` : etiqueta}
            aria-required={required || undefined}
            aria-describedby={describirPor(id, error, ayuda)}
            className={cn(
              "flex min-h-11 w-full items-center gap-2 rounded-4xl border border-input bg-card px-4 py-2 text-left text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
              !texto && "text-muted-foreground",
              error && "border-destructive ring-[3px] ring-destructive/20",
            )}
          >
            <span className="flex-1">{texto || MARCADOR[modo]}</span>
            <Icono aria-hidden="true" className="size-4 shrink-0 opacity-60" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" contenedor={contenedor} className="w-auto gap-0 p-0">
          <div className="sm:flex">
            {conFecha && (
              <Calendar
                mode="single"
                required
                locale={es}
                captionLayout="dropdown"
                startMonth={new Date(Math.min(ANIO_INICIAL, anioDelValor), 0)}
                endMonth={new Date(Math.max(hoy.getFullYear(), anioDelValor) + ANIOS_HACIA_ADELANTE, 11)}
                selected={partes.fecha}
                defaultMonth={partes.fecha}
                onSelect={elegirDia}
                autoFocus
                className="[--cell-radius:var(--radius-lg)]"
              />
            )}
            {conHora && (
              <div
                className={cn(
                  "flex flex-col divide-y sm:h-[19rem] sm:flex-row sm:divide-x sm:divide-y-0",
                  conFecha && "border-t sm:border-t-0 sm:border-l",
                )}
              >
                <Columna etiqueta="Horas">
                  {HORAS.map((hora) => (
                    <Opcion key={hora} activa={partes.hora === hora} alElegir={() => elegirHora(hora)}>
                      {dosCifras(hora)}
                    </Opcion>
                  ))}
                </Columna>
                <Columna etiqueta="Minutos">
                  {minutosPosibles.map((minutos) => (
                    <Opcion key={minutos} activa={partes.minutos === minutos} alElegir={() => elegirMinutos(minutos)}>
                      {dosCifras(minutos)}
                    </Opcion>
                  ))}
                </Columna>
              </div>
            )}
          </div>
          {hayPie && (
            <div className="flex justify-end gap-2 border-t p-2">
              {conBorrar && (
                <Button type="button" variant="ghost" size="sm" onClick={borrar}>
                  Borrar
                </Button>
              )}
              {conHora && (
                <Button type="button" size="sm" onClick={() => setAbierto(false)}>
                  Listo
                </Button>
              )}
            </div>
          )}
        </PopoverContent>
      </Popover>
    </Envoltura>
  );
}

/** Una columna de números que se desliza: en vertical en pantallas anchas y en horizontal en las angostas. */
export function Columna({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <ScrollArea className="w-64 sm:w-auto">
      <div role="group" aria-label={etiqueta} className="flex p-2 sm:flex-col">
        {children}
      </div>
      <ScrollBar orientation="horizontal" className="sm:hidden" />
    </ScrollArea>
  );
}

export function Opcion({
  activa,
  alElegir,
  deshabilitada = false,
  nombre,
  children,
}: {
  activa: boolean;
  alElegir: () => void;
  /** Se ve, pero no se puede elegir (por ejemplo, una hora que ya pasó). */
  deshabilitada?: boolean;
  /** Cómo se anuncia a un lector de pantalla, si el número solo no alcanza. */
  nombre?: string;
  children: ReactNode;
}) {
  const boton = useRef<HTMLButtonElement>(null);
  // Al abrirse el selector, la lista se desplaza hasta lo que ya estaba elegido.
  useEffect(() => {
    if (activa) boton.current?.scrollIntoView?.({ block: "center" });
    // Solo al aparecer: después, elegir otra opción no mueve la lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Button
      ref={boton}
      type="button"
      size="icon"
      variant={activa ? "default" : "ghost"}
      aria-pressed={activa}
      aria-label={nombre}
      disabled={deshabilitada}
      className={cn("aspect-square shrink-0 sm:w-full", deshabilitada && "line-through")}
      onClick={alElegir}
    >
      {children}
    </Button>
  );
}
