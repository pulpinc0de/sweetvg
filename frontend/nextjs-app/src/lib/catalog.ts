import type { Product, ProductGroup, ProductTint } from "@/types/catalog";

const priceFormatter = new Intl.NumberFormat("es-AR");

export const formatPrice = (value: number): string => `$${priceFormatter.format(value)}`;

const tintColors: Record<ProductTint, [string, string]> = {
  choc: ["#ead2c2", "#e3c6b3"],
  rose: ["#f7ddd6", "#f2d2c9"],
  butter: ["#f9ebcb", "#f4e1b6"],
  sage: ["#e2eada", "#d8e3cb"],
  peach: ["#fadfc9", "#f5d3b6"],
};

export const stripedBackground = (tint: ProductTint, stripe: number): string => {
  const [a, b] = tintColors[tint];
  return `repeating-linear-gradient(135deg,${a} 0 ${stripe}px,${b} ${stripe}px ${stripe * 2}px)`;
};

/** Agrupa las presentaciones de un mismo producto conservando el orden del catálogo. */
export const groupVariants = (products: Product[]): Product[][] => {
  const families = new Map<string, Product[]>();
  for (const product of products) {
    const key = product.familyId ?? String(product.id);
    families.set(key, [...(families.get(key) ?? []), product]);
  }
  return [...families.values()];
};

export const productDisplayName = (product: Product): string =>
  product.variantLabel ? `${product.name} · ${product.variantLabel}` : product.name;

export const isOutOfStock = (product: Product): boolean =>
  product.kind !== "mesa" && product.stock === 0;

export const isLowStock = (product: Product): boolean =>
  product.kind === "std" && product.stock > 0 && product.stock <= 3;

export const filterGroups = (
  groups: ProductGroup[],
  category: string,
  query: string,
): ProductGroup[] => {
  const normalizedQuery = query.trim().toLowerCase();
  return groups
    .filter((group) => category === "Todos" || group.title === category)
    .map((group) => ({
      ...group,
      products: group.products.filter((product) =>
        `${product.name} ${product.description}`.toLowerCase().includes(normalizedQuery),
      ),
    }))
    .filter((group) => group.products.length > 0);
};
