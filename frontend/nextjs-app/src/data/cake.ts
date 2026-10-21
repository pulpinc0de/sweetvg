import type { Coating, TierSize } from "@/types/cake";
import { productGroups } from "./products";

// Valores de ejemplo: el precio por kg y los tamaños los definirá el catálogo del backend (IRQ-02).
export const coatings: Coating[] = [
  { id: "cream", label: "Crema", pricePerKg: 24000 },
  { id: "fondant", label: "Pasta de Azúcar", pricePerKg: 32000 },
];

export const shapes = ["Redonda", "Cuadrada", "Ovalada", "Corazón", "Mariposa", "Estrella", "Otra"] as const;
export const otherShape = "Otra";

export const tierCounts = [1, 2, 3, 4, 5];
export const minTierWeightKg = 1;

export const flavors = ["Marmolado", "Chocolate", "Café", "Vainilla", "Limón", "Otro"];
export const fillings = [
  "Dulce de leche",
  "Hojaldre y dulce de leche",
  "Crema de frutos rojos",
  "Crema con frutilla",
  "Nutella",
  "Crema Oreo",
  "Otro",
];
export const otherOption = "Otro";

const genericSizes: TierSize[] = [
  { id: "s", label: "Chico", portions: 10 },
  { id: "m", label: "Mediano", portions: 20 },
  { id: "l", label: "Grande", portions: 30 },
];

export const sizesByShape: Record<string, TierSize[]> = {
  Redonda: [
    { id: "16", label: "16 cm", portions: 8 },
    { id: "20", label: "20 cm", portions: 12 },
    { id: "24", label: "24 cm", portions: 20 },
    { id: "28", label: "28 cm", portions: 30 },
    { id: "32", label: "32 cm", portions: 40 },
  ],
  Cuadrada: [
    { id: "16", label: "16 cm", portions: 12 },
    { id: "20", label: "20 cm", portions: 20 },
    { id: "24", label: "24 cm", portions: 30 },
    { id: "28", label: "28 cm", portions: 42 },
  ],
  Ovalada: [
    { id: "20", label: "20 × 14 cm", portions: 10 },
    { id: "26", label: "26 × 18 cm", portions: 20 },
    { id: "32", label: "32 × 22 cm", portions: 32 },
  ],
  Corazón: [
    { id: "18", label: "18 cm", portions: 8 },
    { id: "22", label: "22 cm", portions: 14 },
    { id: "26", label: "26 cm", portions: 22 },
  ],
  Mariposa: [
    { id: "24", label: "24 cm", portions: 14 },
    { id: "30", label: "30 cm", portions: 24 },
  ],
  Estrella: [
    { id: "22", label: "22 cm", portions: 12 },
    { id: "28", label: "28 cm", portions: 22 },
  ],
  Otra: genericSizes,
};

export const maxReferenceImages = 5;
export const maxImageSizeMb = 5;
export const acceptedImageTypes = ["image/jpeg", "image/png"];

// Plazo de respuesta configurable por el negocio, en días corridos.
export const responseDays = 2;
export const minDaysCake = 4;
export const minDaysWithSweetTable = 60;
export const minSweetTableUnits = 6;
export const sweetTableStep = 6;

export interface DateRange {
  start: string;
  end: string;
}

export const nonWorkingPeriods: DateRange[] = [{ start: "2026-11-12", end: "2026-11-19" }];

// Horario comercial por día de la semana (0 = domingo). Cada tramo es [desde, hasta) en horas.
const morning: [number, number] = [8, 12];
const afternoon: [number, number] = [16, 20];
export const businessHours: Record<number, [number, number][]> = {
  0: [],
  1: [morning, afternoon],
  2: [morning, afternoon],
  3: [morning, afternoon],
  4: [morning, afternoon],
  5: [morning, afternoon],
  6: [morning],
};

export const sweetTableProducts = productGroups
  .flatMap((group) => group.products)
  .filter((product) => product.kind === "mesa");
