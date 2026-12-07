"use client";

import { format, parse } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { useId, useState } from "react";
import { es } from "react-day-picker/locale";
import { Button } from "@/components/primitivos/button";
import { Calendar } from "@/components/primitivos/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/primitivos/popover";
import { Envoltura, describirPor } from "@/components/ui/Campo";
import { Columna, Opcion } from "@/components/ui/CampoFechaHora";
import { useContenedorDeDialogo } from "@/hooks/useContenedorDeDialogo";
import { cn } from "@/lib/utils";
import type { DiaDeRetiro } from "@/types/compras";

const FORMATO_FECHA = "yyyy-MM-dd";
const aFecha = (fecha: string) => parse(fecha, FORMATO_FECHA, new Date());
const aTexto = (fecha: Date) => format(fecha, FORMATO_FECHA);

interface Props {
  etiqueta: string;
  /** Los días en que se atiende, con las horas de cada uno. Los demás (pasados, cerrados) quedan bloqueados. */
  dias: DiaDeRetiro[];
  /** El día de hoy según el servidor: se marca, aunque ya no se pueda retirar. */
  hoy: string;
  /** El día elegido (`AAAA-MM-DD`) o un texto vacío. */
  fecha: string;
  /** La hora elegida (`HH:mm`) o un texto vacío. Siempre es una de las que el servidor ofrece ese día. */
  hora: string;
  alCambiar: (fecha: string, hora: string) => void;
  deshabilitado?: boolean;
  error?: string;
  /** Por qué hay días bloqueados (por ejemplo, la anticipación que pide el pedido). La escribe el servidor. */
  aclaracion?: string;
  /** Con las esquinas apenas redondeadas, en el campo y en el desplegable. */
  recto?: boolean;
}

/**
 * Elegir el día y la hora de retiro en un mismo desplegable: el calendario y, al costado, las horas y
 * los minutos. Solo se pueden elegir los días y las horas que el servidor ofrece; el resto se ve
 * bloqueado (los días pasados o sin atención, y las horas de hoy que ya pasaron).
 */
export function CampoRetiro({
  etiqueta,
  dias,
  hoy,
  fecha,
  hora,
  alCambiar,
  deshabilitado = false,
  error,
  aclaracion,
  recto = false,
}: Props) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const { referencia, contenedor, alAbrir } = useContenedorDeDialogo<HTMLButtonElement>();

  const conLugar = new Set(dias.filter((dia) => dia.horas.length > 0).map((dia) => dia.fecha));
  const meses = [...new Set([hoy, ...dias.map((dia) => dia.fecha)].map((dia) => dia.slice(0, 7)))].sort();
  // Sin un día elegido, se abre en el primer mes donde hay lugar: con una anticipación larga
  // (30 o 60 días) el mes de hoy no tiene ningún día para elegir.
  const primerDiaConLugar = dias.find((dia) => dia.horas.length > 0);
  const abrirEn = fecha || primerDiaConLugar?.fecha || hoy;

  const diaElegido = dias.find((dia) => dia.fecha === fecha);
  const horarios = [
    ...(diaElegido?.horas ?? []).map((texto) => ({ texto, pasada: false })),
    ...(diaElegido?.horasPasadas ?? []).map((texto) => ({ texto, pasada: true })),
  ].sort((a, b) => a.texto.localeCompare(b.texto));
  const horasDelDia = [...new Set(horarios.map(({ texto }) => texto.slice(0, 2)))];
  const [horaElegida, minutosElegidos] = hora ? hora.split(":") : [undefined, undefined];
  const minutosDeLaHora = horarios.filter(({ texto }) => texto.startsWith(`${horaElegida}:`));

  const ayuda = aclaracion ?? "Los días en gris no están disponibles.";
  const textoFecha = fecha ? format(aFecha(fecha), "dd/MM/yyyy") : "";
  const texto = textoFecha ? `${textoFecha} ${hora || "--:--"}` : "";

  function elegirHora(nueva: string) {
    const disponibles = horarios.filter(({ texto: h, pasada }) => h.startsWith(`${nueva}:`) && !pasada);
    // Si la hora nueva también tiene los mismos minutos, se conservan; si no, el primero que haya.
    const minutos = disponibles.find(({ texto: h }) => h.slice(3) === minutosElegidos) ?? disponibles[0];
    if (minutos) alCambiar(fecha, minutos.texto);
  }

  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda}>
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
            disabled={deshabilitado}
            aria-label={texto ? `${etiqueta}: ${texto}` : etiqueta}
            aria-describedby={describirPor(id, error, ayuda)}
            className={cn(
              "flex min-h-11 w-full items-center gap-2 rounded-4xl border border-input bg-card px-4 py-2 text-left text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
              !texto && "text-muted-foreground",
              error && "border-destructive ring-[3px] ring-destructive/20",
              recto && "rounded-md",
            )}
          >
            <span className="flex-1">{texto || "dd/mm/aaaa hh:mm"}</span>
            <CalendarIcon aria-hidden="true" className="size-4 shrink-0 opacity-60" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          contenedor={contenedor}
          className={cn("w-auto gap-0 p-0", recto && "rounded-md **:data-[slot=button]:rounded-sm")}
        >
          <div className="sm:flex">
            <Calendar
              mode="single"
              required
              locale={es}
              today={aFecha(hoy)}
              startMonth={aFecha(`${meses[0]}-01`)}
              endMonth={aFecha(`${meses[meses.length - 1]}-01`)}
              defaultMonth={aFecha(abrirEn)}
              selected={fecha ? aFecha(fecha) : undefined}
              disabled={(dia) => !conLugar.has(aTexto(dia))}
              onSelect={(dia) => {
                // Tocar el día que ya estaba elegido no borra la hora.
                if (aTexto(dia) !== fecha) alCambiar(aTexto(dia), "");
              }}
              autoFocus
              className={recto ? "[--cell-radius:var(--radius-sm)]" : "[--cell-radius:var(--radius-lg)]"}
            />
            <div className="flex min-h-24 flex-col justify-center border-t sm:min-w-44 sm:border-t-0 sm:border-l">
              {fecha === "" ? (
                <p className="p-4 text-center text-sm text-ink-soft">Primero elegí un día.</p>
              ) : (diaElegido?.horas.length ?? 0) === 0 ? (
                <p className="p-4 text-center text-sm text-ink-soft">
                  Ya no quedan horarios disponibles para este día.
                </p>
              ) : (
                <div className="flex flex-col divide-y sm:h-[19rem] sm:flex-row sm:divide-x sm:divide-y-0">
                  <Columna etiqueta="Horas">
                    {horasDelDia.map((h) => {
                      const hayLugar = horarios.some(({ texto: t, pasada }) => t.startsWith(`${h}:`) && !pasada);
                      return (
                        <Opcion
                          key={h}
                          activa={horaElegida === h}
                          deshabilitada={!hayLugar}
                          nombre={hayLugar ? `${h} horas` : `${h} horas, ya pasó`}
                          alElegir={() => elegirHora(h)}
                        >
                          {h}
                        </Opcion>
                      );
                    })}
                  </Columna>
                  {horaElegida !== undefined && (
                    <Columna etiqueta="Minutos">
                      {minutosDeLaHora.map(({ texto: t, pasada }) => (
                        <Opcion
                          key={t}
                          activa={minutosElegidos === t.slice(3)}
                          deshabilitada={pasada}
                          nombre={pasada ? `${t.slice(3)} minutos, ya pasó` : `${t.slice(3)} minutos`}
                          alElegir={() => alCambiar(fecha, t)}
                        >
                          {t.slice(3)}
                        </Opcion>
                      ))}
                    </Columna>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-end border-t p-2">
            <Button type="button" size="sm" onClick={() => setAbierto(false)}>
              Listo
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </Envoltura>
  );
}
