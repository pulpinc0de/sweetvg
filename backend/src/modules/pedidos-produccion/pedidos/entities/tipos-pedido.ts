/** Qué se pide en un pedido personalizado. */
export const TipoPedido = {
  Torta: 'Torta',
  MesaDulce: 'MesaDulce',
  TortaConMesaDulce: 'TortaConMesaDulce',
} as const;
export type TipoPedido = (typeof TipoPedido)[keyof typeof TipoPedido];

export const Cubierta = {
  Crema: 'Crema',
  PastaDeAzucar: 'PastaDeAzucar',
} as const;
export type Cubierta = (typeof Cubierta)[keyof typeof Cubierta];
