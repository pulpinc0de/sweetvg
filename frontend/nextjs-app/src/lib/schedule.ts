import { businessHours, nonWorkingPeriods } from "@/data/cake";

const dayMs = 86_400_000;
const slotMinutes = 30;

export const toIsoDate = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

export const parseIsoDate = (iso: string): Date => {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export const addDays = (iso: string, days: number): string => {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
};

export const diffInDays = (fromIso: string, toIso: string): number =>
  Math.round((parseIsoDate(toIso).getTime() - parseIsoDate(fromIso).getTime()) / dayMs);

export const isWorkingDay = (iso: string): boolean => {
  const inClosedPeriod = nonWorkingPeriods.some(({ start, end }) => iso >= start && iso <= end);
  return !inClosedPeriod && businessHours[parseIsoDate(iso).getDay()].length > 0;
};

export const getMinPickupDate = (todayIso: string, minDays: number): string => {
  let candidate = addDays(todayIso, minDays);
  while (!isWorkingDay(candidate)) candidate = addDays(candidate, 1);
  return candidate;
};

export const isSelectableDate = (iso: string, minDateIso: string): boolean =>
  iso >= minDateIso && isWorkingDay(iso);

export const getNextAvailableDates = (minDateIso: string, count: number): string[] => {
  const dates: string[] = [];
  let candidate = minDateIso;
  while (dates.length < count) {
    if (isWorkingDay(candidate)) dates.push(candidate);
    candidate = addDays(candidate, 1);
  }
  return dates;
};

export const getTimeSlots = (iso: string): string[] => {
  const slots: string[] = [];
  for (const [from, to] of businessHours[parseIsoDate(iso).getDay()]) {
    for (let minutes = from * 60; minutes < to * 60; minutes += slotMinutes) {
      const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
      const mm = String(minutes % 60).padStart(2, "0");
      slots.push(`${hh}:${mm}`);
    }
  }
  return slots;
};

const dateFormatter = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" });
const shortDateFormatter = new Intl.DateTimeFormat("es-AR", { weekday: "short", day: "numeric", month: "short" });
const monthFormatter = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" });

export const formatLongDate = (iso: string): string => dateFormatter.format(parseIsoDate(iso));
export const formatShortDate = (iso: string): string => shortDateFormatter.format(parseIsoDate(iso));
export const formatMonth = (year: number, month: number): string => monthFormatter.format(new Date(year, month, 1));
