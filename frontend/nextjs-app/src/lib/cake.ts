import {
  coatings,
  minSweetTableUnits,
  minTierWeightKg,
  otherOption,
  otherShape,
  sizesByShape,
} from "@/data/cake";
import type { Product } from "@/types/catalog";
import type { Coating, CoatingId, FormErrors, PickupSelection, SweetTableOrder, TierForm } from "@/types/cake";

export const createEmptyTier = (): TierForm => ({
  sizeId: "",
  weightKg: String(minTierWeightKg),
  flavor: "",
  flavorOther: "",
  filling: "",
  fillingOther: "",
});

export const resizeTiers = (tiers: TierForm[], count: number): TierForm[] =>
  Array.from({ length: count }, (_, index) => tiers[index] ?? createEmptyTier());

export const getCoating = (id: CoatingId): Coating => coatings.find((coating) => coating.id === id) ?? coatings[0];

export const parseWeight = (value: string): number => {
  const weight = Number(value.replace(",", "."));
  return Number.isFinite(weight) && weight > 0 ? weight : 0;
};

export const getTierPortions = (shape: string, tier: TierForm): number =>
  sizesByShape[shape]?.find((size) => size.id === tier.sizeId)?.portions ?? 0;

export const getTotalWeight = (tiers: TierForm[]): number =>
  tiers.reduce((total, tier) => total + parseWeight(tier.weightKg), 0);

export const getTotalPortions = (shape: string, tiers: TierForm[]): number =>
  tiers.reduce((total, tier) => total + getTierPortions(shape, tier), 0);

export const getBasePrice = (coating: Coating, tiers: TierForm[]): number =>
  Math.round(getTotalWeight(tiers) * coating.pricePerKg);

// El precio del catálogo es por docena.
export const getSweetTableLineTotal = (product: Product, quantity: number): number =>
  Math.round((quantity * product.price) / 12);

export const getSweetTableSubtotal = (order: SweetTableOrder | null, products: Product[]): number => {
  if (!order) return 0;
  return products.reduce((total, product) => total + getSweetTableLineTotal(product, order.quantities[product.id] ?? 0), 0);
};

export const validateSweetTable = (quantities: Record<number, number>): string | null => {
  const selected = Object.values(quantities).filter((quantity) => quantity > 0);
  if (selected.length === 0) return "Debe seleccionar al menos un producto para agregar la mesa dulce.";
  if (selected.some((quantity) => quantity < minSweetTableUnits)) return "La cantidad mínima por producto es de 6 unidades.";
  return null;
};

interface RequestDraft {
  shape: string;
  shapeOther: string;
  tiers: TierForm[];
  pickup: PickupSelection | null;
}

export const validateRequest = ({ shape, shapeOther, tiers, pickup }: RequestDraft): FormErrors => {
  const errors: FormErrors = {};
  if (!shape) errors.shape = "Elegí la forma de la torta.";
  if (shape === otherShape && !shapeOther.trim()) errors.shapeOther = "Debés especificar la forma.";

  tiers.forEach((tier, index) => {
    if (!tier.sizeId) errors[`tier-${index}-size`] = "Elegí un tamaño.";
    if (parseWeight(tier.weightKg) < minTierWeightKg) errors[`tier-${index}-weight`] = "El peso mínimo por piso es de 1 kg.";
    if (!tier.flavor) errors[`tier-${index}-flavor`] = "Elegí un sabor de masa.";
    if (tier.flavor === otherOption && !tier.flavorOther.trim()) errors[`tier-${index}-flavorOther`] = "Debés describir el sabor deseado.";
    if (!tier.filling) errors[`tier-${index}-filling`] = "Elegí un relleno.";
    if (tier.filling === otherOption && !tier.fillingOther.trim()) errors[`tier-${index}-fillingOther`] = "Debés describir el relleno deseado.";
  });

  if (!pickup?.date) errors.pickupDate = "Elegí la fecha de retiro.";
  else if (!pickup.time) errors.pickupTime = "Elegí el horario de retiro.";
  return errors;
};
