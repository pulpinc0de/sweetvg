"use client";

import { useState } from "react";
import {
  formatLongDate,
  formatMonth,
  formatShortDate,
  getNextAvailableDates,
  getTimeSlots,
  isSelectableDate,
  parseIsoDate,
  toIsoDate,
} from "@/lib/schedule";
import type { PickupSelection } from "@/types/cake";
import { ChevronLeftIcon, ChevronRightIcon } from "../catalog/Icons";
import { FieldError } from "./FormControls";

interface PickupSchedulerProps {
  today: string | null;
  minDate: string | null;
  minDays: number;
  value: PickupSelection | null;
  dateError?: string;
  timeError?: string;
  onChange: (value: PickupSelection | null) => void;
}

const weekdays = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];
const suggestedDatesCount = 3;

interface CalendarProps {
  today: string;
  minDate: string;
  selected?: string;
  onSelect: (iso: string) => void;
}

function Calendar({ today, minDate, selected, onSelect }: CalendarProps) {
  const initial = parseIsoDate(selected ?? minDate);
  const [cursor, setCursor] = useState({ year: initial.getFullYear(), month: initial.getMonth() });

  const firstDay = new Date(cursor.year, cursor.month, 1);
  const leadingBlanks = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const minMonth = parseIsoDate(minDate);
  const atFirstMonth = cursor.year === minMonth.getFullYear() && cursor.month === minMonth.getMonth();

  const moveMonth = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  };

  const navButton =
    "flex size-11 items-center justify-center rounded-full text-terracotta-text hover:bg-blush disabled:cursor-not-allowed disabled:opacity-35";

  return (
    <div className="w-full max-w-[420px] rounded-2xl border border-line bg-cream p-3 sm:p-4">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label="Mes anterior" disabled={atFirstMonth} onClick={() => moveMonth(-1)} className={navButton}>
          <ChevronLeftIcon size={20} />
        </button>
        <h3 className="font-serif text-xl capitalize" aria-live="polite">
          {formatMonth(cursor.year, cursor.month)}
        </h3>
        <button type="button" aria-label="Mes siguiente" onClick={() => moveMonth(1)} className={navButton}>
          <ChevronRightIcon size={20} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map((weekday) => (
          <span key={weekday} className="py-1.5 text-[13px] font-semibold text-ink-soft">
            {weekday}
          </span>
        ))}
        {Array.from({ length: leadingBlanks }, (_, index) => (
          <span key={`blank-${index}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const iso = toIsoDate(new Date(cursor.year, cursor.month, index + 1));
          const selectable = isSelectableDate(iso, minDate);
          const isSelected = iso === selected;
          return (
            <button
              key={iso}
              type="button"
              disabled={!selectable}
              aria-pressed={isSelected}
              aria-label={formatLongDate(iso)}
              onClick={() => onSelect(iso)}
              className={`flex aspect-square min-h-11 items-center justify-center rounded-full text-[15px] font-medium tabular-nums ${
                isSelected
                  ? "bg-terracotta text-white"
                  : selectable
                    ? "hover:bg-blush"
                    : "cursor-not-allowed text-[#b9a798] line-through decoration-[#d9c3a4]"
              } ${iso === today && !isSelected ? "ring-1 ring-ink-soft" : ""}`}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function PickupScheduler({ today, minDate, minDays, value, dateError, timeError, onChange }: PickupSchedulerProps) {
  if (!today || !minDate) {
    return <p className="text-[15px] text-ink-soft">Cargando calendario…</p>;
  }

  const timeSlots = value?.date ? getTimeSlots(value.date) : [];
  const suggestions = getNextAvailableDates(minDate, suggestedDatesCount);

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-[10px] bg-[#fbeacb] px-3.5 py-2.5 text-[14px] text-amber-text">
        Anticipación mínima: {minDays} días corridos. Primera fecha disponible: <strong>{formatLongDate(minDate)}</strong>.
      </div>

      <div className="flex flex-col gap-4">
        <div>
          <h3 className="mb-2 text-[15px] font-semibold">Fecha de retiro</h3>
          {/* key: al cambiar la anticipación mínima el calendario vuelve a la primera fecha disponible. */}
          <Calendar
            key={minDate}
            today={today}
            minDate={minDate}
            selected={value?.date}
            onSelect={(date) => onChange({ date, time: value?.date === date ? value.time : "" })}
          />
          <FieldError id="pickupDate-error" message={dateError} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-ink-soft">Próximas fechas:</span>
          {suggestions.map((iso) => (
            <button
              key={iso}
              type="button"
              onClick={() => onChange({ date: iso, time: value?.date === iso ? value.time : "" })}
              className="min-h-11 rounded-full border-[1.5px] border-line-strong px-4 text-sm font-medium capitalize hover:border-terracotta"
            >
              {formatShortDate(iso)}
            </button>
          ))}
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 text-[15px] font-semibold">Horario de retiro</legend>
        {value?.date ? (
          <div className="flex flex-wrap gap-2">
            {timeSlots.map((slot) => (
              <label key={slot} className="cursor-pointer">
                <input
                  type="radio"
                  name="pickupTime"
                  value={slot}
                  checked={value.time === slot}
                  onChange={() => onChange({ date: value.date, time: slot })}
                  className="peer sr-only"
                />
                <span className="inline-flex min-h-11 min-w-[78px] items-center justify-center rounded-full border-[1.5px] border-line-strong bg-cream px-3 text-[15px] font-medium tabular-nums hover:border-terracotta peer-checked:border-ink peer-checked:bg-ink peer-checked:text-cream peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-terracotta">
                  {slot}
                </span>
              </label>
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-soft">Elegí primero una fecha para ver los horarios.</p>
        )}
        <p className="mt-2 text-sm text-ink-soft">Lunes a viernes de 08:00 a 12:00 y de 16:00 a 20:00 · Sábados de 08:00 a 12:00.</p>
        <FieldError id="pickupTime-error" message={timeError} />
      </fieldset>
    </div>
  );
}
