import type { ProductGroup } from "@/types/catalog";

export const productGroups: ProductGroup[] = [
  {
    title: "Tortas",
    note: "De vidriera, por porción o enteras",
    products: [
      { id: 1, familyId: "choco-dulce-de-leche", variantLabel: "Porción", name: "Torta de chocolate y dulce de leche", description: "Bizcocho húmedo de chocolate, dulce de leche repostero y ganache.", price: 5400, unit: "por porción", kind: "std", stock: 10, tint: "choc" },
      { id: 2, familyId: "choco-dulce-de-leche", variantLabel: "Entera", name: "Torta de chocolate y dulce de leche", description: "Bizcocho húmedo de chocolate, dulce de leche repostero y ganache.", price: 34000, unit: "entera", kind: "std", stock: 3, tint: "choc" },
      { id: 11, familyId: "selva-negra", variantLabel: "Porción", name: "Torta Selva Negra", description: "Bizcocho de chocolate, crema chantilly, cerezas y virutas de chocolate.", price: 5600, unit: "por porción", kind: "std", stock: 8, tint: "choc" },
      { id: 12, familyId: "selva-negra", variantLabel: "Entera", name: "Torta Selva Negra", description: "Bizcocho de chocolate, crema chantilly, cerezas y virutas de chocolate.", price: 36000, unit: "entera", kind: "std", stock: 0, tint: "choc" },
      { id: 4, familyId: "cheesecake", variantLabel: "Porción", name: "Cheesecake de frutos rojos", description: "Base de galleta, queso cremoso y coulis de frutos rojos.", price: 5200, unit: "por porción", kind: "std", stock: 3, tint: "rose" },
      { id: 13, familyId: "cheesecake", variantLabel: "Entera", name: "Cheesecake de frutos rojos", description: "Base de galleta, queso cremoso y coulis de frutos rojos.", price: 32000, unit: "entera", kind: "std", stock: 2, tint: "rose" },
    ],
  },
  {
    title: "Tartas",
    note: "Por porción o enteras · Listas en vidriera",
    products: [
      { id: 3, familyId: "lemon-pie", variantLabel: "Porción", name: "Lemon pie", description: "Masa sablée, crema de limón y merengue flameado.", price: 4800, unit: "por porción", kind: "std", stock: 12, tint: "butter" },
      { id: 14, familyId: "lemon-pie", variantLabel: "Entera", name: "Lemon pie", description: "Masa sablée, crema de limón y merengue flameado.", price: 26000, unit: "entera", kind: "std", stock: 4, tint: "butter" },
      { id: 15, familyId: "tarta-frutillas", variantLabel: "Porción", name: "Tarta de frutillas", description: "Masa sablée, crema pastelera y frutillas frescas.", price: 5000, unit: "por porción", kind: "std", stock: 6, tint: "rose" },
      { id: 16, familyId: "tarta-frutillas", variantLabel: "Entera", name: "Tarta de frutillas", description: "Masa sablée, crema pastelera y frutillas frescas.", price: 24000, unit: "entera", kind: "std", stock: 2, tint: "rose" },
    ],
  },
  {
    title: "Cajas dulces",
    note: "Ideales para regalar",
    products: [
      { id: 5, name: "Box dulce surtido", description: "Alfajores, brownies y budincitos en caja de regalo.", price: 18500, unit: "pack", kind: "std", stock: 8, tint: "peach" },
    ],
  },
  {
    title: "Packs",
    note: "Para compartir en casa",
    products: [
      { id: 6, name: "Pack de alfajores x6", description: "Alfajores de maicena con dulce de leche y coco.", price: 9800, unit: "pack", kind: "std", stock: 20, tint: "butter" },
      { id: 7, name: "Pack de brownies x4", description: "Brownies de chocolate semiamargo con nueces.", price: 8600, unit: "pack", kind: "std", stock: 0, tint: "choc" },
    ],
  },
  {
    title: "Mesa dulce",
    note: "Para eventos · Se piden con anticipación",
    products: [
      { id: 8, name: "Cupcakes", description: "Vainilla o chocolate con crema de manteca decorada.", price: 16000, unit: "por docena", kind: "mesa", stock: 99, tint: "rose" },
      { id: 9, name: "Brigadeiros", description: "Clásicos de chocolate, con granas o coco.", price: 12000, unit: "por docena", kind: "mesa", stock: 99, tint: "choc" },
      { id: 10, name: "Galletitas decoradas", description: "Manteca y vainilla con glasé a tema de tu evento.", price: 14000, unit: "por docena", kind: "mesa", stock: 99, tint: "sage" },
    ],
  },
];

export const closedPeriodMessage =
  "El local no estará disponible del 12 al 19 de noviembre. Podés seguir armando tu pedido y lo preparamos al volver.";
