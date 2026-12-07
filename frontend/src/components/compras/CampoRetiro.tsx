"use client";

import { createTheme, ThemeProvider } from "@mui/material/styles";
import type {} from "@mui/x-date-pickers/themeAugmentation";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { esES } from "@mui/x-date-pickers/locales";
import { renderMultiSectionDigitalClockTimeView } from "@mui/x-date-pickers/timeViewRenderers";
import dayjs, { type Dayjs } from "dayjs";
import "dayjs/locale/es";
import { useState } from "react";
import { useContenedorDeDialogo } from "@/hooks/useContenedorDeDialogo";
import type { DiaDeRetiro } from "@/types/compras";

const FORMATO_FECHA = "YYYY-MM-DD";

/** El selector de Material UI vestido con la paleta y la letra de SweetVG. */
const TEMA = createTheme({
  palette: {
    primary: { main: "#b5532f", contrastText: "#ffffff" },
    error: { main: "#a3261b" },
    text: { primary: "#4a2f22", secondary: "#6a4e40" },
    background: { paper: "#fffdf6" },
    divider: "#d9d3b0",
  },
  shape: { borderRadius: 6 },
  typography: { fontFamily: "var(--font-crimson), serif", button: { textTransform: "none", fontWeight: 600 } },
  components: {
    MuiPickersOutlinedInput: { styleOverrides: { root: { backgroundColor: "#fffdf6" } } },
    MuiPickerDay: { styleOverrides: { root: { "&.Mui-disabled": { textDecoration: "line-through" } } } },
  },
});

const TEXTOS = { ...esES.components.MuiLocalizationProvider.defaultProps.localeText, okButtonLabel: "Listo" };

/** El mayor paso que alcanza para ofrecer todos los minutos del servidor (hoy, de 30 en 30). */
function pasoDeMinutos(dias: DiaDeRetiro[]): number {
  const divisor = (a: number, b: number): number => (b === 0 ? a : divisor(b, a % b));
  return dias.flatMap((dia) => dia.horas).reduce((paso, hora) => divisor(paso, Number(hora.slice(3))), 30);
}

interface Props {
  etiqueta: string;
  /** Los días en que se atiende, con las horas de cada uno. Los demás (pasados, cerrados) quedan bloqueados. */
  dias: DiaDeRetiro[];
  /** El día de hoy según el servidor. */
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
}

/**
 * Elegir el día y la hora de retiro: el calendario y, al costado, las horas y los minutos. Solo se
 * pueden elegir los días y las horas que el servidor ofrece.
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
}: Props) {
  const [abierto, setAbierto] = useState(false);
  const { referencia, contenedor, alAbrir } = useContenedorDeDialogo<HTMLDivElement>();

  const horasPorDia = new Map(dias.filter((dia) => dia.horas.length > 0).map((dia) => [dia.fecha, dia.horas]));
  const horasDe = (momento: Dayjs) => horasPorDia.get(momento.format(FORMATO_FECHA)) ?? [];
  const conLugar = [...horasPorDia.keys()].sort();
  // Sin un día elegido, se abre en el primero con lugar: con una anticipación larga, el mes de hoy no tiene ninguno.
  const diaDeReferencia = fecha || conLugar[0] || hoy;
  const referenciaInicial = dayjs(`${diaDeReferencia}T${horasPorDia.get(diaDeReferencia)?.[0] ?? "00:00"}`);

  function abrir() {
    if (deshabilitado) return;
    alAbrir();
    setAbierto(true);
  }

  function elegir(momento: Dayjs | null) {
    if (!momento?.isValid()) return;
    const dia = momento.format(FORMATO_FECHA);
    const horas = horasPorDia.get(dia);
    if (!horas) return;
    // Al cambiar de día se conserva la hora si ese día también la tiene; al cambiar de hora, si el
    // minuto no está libre, se toma el primero de esa hora.
    const buscada = dia === fecha ? momento.format("HH:mm") : hora;
    const elegida = horas.includes(buscada)
      ? buscada
      : (horas.find((h) => h.startsWith(buscada.slice(0, 3)) && buscada !== "") ?? horas[0]);
    alCambiar(dia, elegida);
  }

  return (
    <ThemeProvider theme={TEMA}>
      <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="es" localeText={TEXTOS}>
        <div ref={referencia}>
          <DateTimePicker
            label={etiqueta}
            value={fecha && hora ? dayjs(`${fecha}T${hora}`) : null}
            referenceDate={referenciaInicial}
            onChange={elegir}
            open={abierto}
            onOpen={abrir}
            onClose={() => setAbierto(false)}
            disabled={deshabilitado}
            format="DD/MM/YYYY HH:mm"
            ampm={false}
            views={["day", "hours", "minutes"]}
            minDate={conLugar.length > 0 ? dayjs(conLugar[0]) : undefined}
            maxDate={conLugar.length > 0 ? dayjs(conLugar[conLugar.length - 1]) : undefined}
            shouldDisableDate={(dia) => horasDe(dia).length === 0}
            shouldDisableTime={(momento, vista) =>
              vista === "hours"
                ? !horasDe(momento).some((h) => h.startsWith(momento.format("HH:")))
                : !horasDe(momento).includes(momento.format("HH:mm"))
            }
            skipDisabled
            timeSteps={{ hours: 1, minutes: pasoDeMinutos(dias) }}
            viewRenderers={{
              hours: renderMultiSectionDigitalClockTimeView,
              minutes: renderMultiSectionDigitalClockTimeView,
            }}
            closeOnSelect={false}
            slotProps={{
              // Se elige en el calendario, no escribiendo: así no se puede cargar un horario que no se ofrece.
              field: { readOnly: true },
              textField: {
                fullWidth: true,
                onClick: abrir,
                error: Boolean(error),
                helperText: error ?? aclaracion ?? "Los días en gris no están disponibles.",
                slotProps: { formHelperText: error ? { role: "alert" } : {} },
              },
              actionBar: { actions: ["accept"] },
              popper: { container: contenedor },
              dialog: { container: contenedor },
            }}
          />
        </div>
      </LocalizationProvider>
    </ThemeProvider>
  );
}
