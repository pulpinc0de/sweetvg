import { useSyncExternalStore } from "react";
import { toIsoDate } from "@/lib/schedule";

const subscribe = () => () => {};
const getSnapshot = () => toIsoDate(new Date());
const getServerSnapshot = () => null;

/** Fecha local de hoy; es null durante el render del servidor para evitar desajustes de hidratación. */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
