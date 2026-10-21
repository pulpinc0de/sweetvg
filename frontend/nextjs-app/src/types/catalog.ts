export type ProductKind = "std" | "mesa";

export type ProductTint = "choc" | "rose" | "butter" | "sage" | "peach";

export type UserRole = "anon" | "client";

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  unit: string;
  kind: ProductKind;
  stock: number;
  tint: ProductTint;
  /** Productos con el mismo familyId son presentaciones del mismo producto (p. ej. porción y entera). */
  familyId?: string;
  variantLabel?: string;
}

export interface ProductGroup {
  title: string;
  note: string;
  products: Product[];
}

export interface CartLine {
  product: Product;
  quantity: number;
}

export type ToastKind = "added" | "noStock";

export interface ToastMessage {
  kind: ToastKind;
  detail?: string;
}
