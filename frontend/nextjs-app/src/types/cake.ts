export type CoatingId = "cream" | "fondant";

export interface Coating {
  id: CoatingId;
  label: string;
  pricePerKg: number;
}

export interface TierSize {
  id: string;
  label: string;
  portions: number;
}

export interface TierForm {
  sizeId: string;
  weightKg: string;
  flavor: string;
  flavorOther: string;
  filling: string;
  fillingOther: string;
}

export interface SweetTableOrder {
  quantities: Record<number, number>;
  theme: string;
}

export interface PickupSelection {
  date: string;
  time: string;
}

export interface ReferenceImage {
  id: string;
  file: File;
  previewUrl: string;
}

export type FormErrors = Record<string, string>;
