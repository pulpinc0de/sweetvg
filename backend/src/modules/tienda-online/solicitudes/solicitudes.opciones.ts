import {
  FormaTorta,
  RellenoTorta,
  SaborTorta,
} from '../../pedidos-produccion/pedidos/entities/piso-torta.entity';
import {
  Cubierta,
  TipoPedido,
} from '../../pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';

/**
 * Los textos con los que se muestran las opciones. Viven acá, en el servidor, para que la
 * pantalla no tenga que conocer los valores internos (sin tildes) ni escribirlos de nuevo.
 */
export const ETIQUETAS_TIPO_PEDIDO: Record<TipoPedido, string> = {
  [TipoPedido.Torta]: 'Torta personalizada',
  [TipoPedido.MesaDulce]: 'Mesa dulce',
  [TipoPedido.TortaConMesaDulce]: 'Torta con mesa dulce',
};

export const ETIQUETAS_CUBIERTA: Record<Cubierta, string> = {
  [Cubierta.Crema]: 'Crema',
  [Cubierta.PastaDeAzucar]: 'Pasta de azúcar',
};

/** Cada cubierta es un producto del catálogo, vendido por kilo: de ahí sale su precio. */
export const PRODUCTO_DE_CUBIERTA: Record<Cubierta, string> = {
  [Cubierta.Crema]: 'Cubierta de crema',
  [Cubierta.PastaDeAzucar]: 'Cubierta de pasta de azúcar',
};
export const PRESENTACION_POR_KILO = 'Kilo';

export const ETIQUETAS_FORMA: Record<FormaTorta, string> = {
  [FormaTorta.Redonda]: 'Redonda',
  [FormaTorta.Cuadrada]: 'Cuadrada',
  [FormaTorta.Ovalada]: 'Ovalada',
  [FormaTorta.Corazon]: 'Corazón',
  [FormaTorta.Mariposa]: 'Mariposa',
  [FormaTorta.Estrella]: 'Estrella',
  [FormaTorta.Otra]: 'Otra',
};

export const ETIQUETAS_SABOR: Record<SaborTorta, string> = {
  [SaborTorta.Marmolado]: 'Marmolado',
  [SaborTorta.Chocolate]: 'Chocolate',
  [SaborTorta.Cafe]: 'Café',
  [SaborTorta.Vainilla]: 'Vainilla',
  [SaborTorta.Limon]: 'Limón',
  [SaborTorta.Otro]: 'Otro',
};

export const ETIQUETAS_RELLENO: Record<RellenoTorta, string> = {
  [RellenoTorta.DulceDeLeche]: 'Dulce de leche',
  [RellenoTorta.HojaldreYDulceDeLeche]: 'Hojaldre y dulce de leche',
  [RellenoTorta.CremaDeFrutosRojos]: 'Crema de frutos rojos',
  [RellenoTorta.CremaConFrutilla]: 'Crema con frutilla',
  [RellenoTorta.Nutella]: 'Nutella',
  [RellenoTorta.CremaOreo]: 'Crema Oreo',
  [RellenoTorta.Otro]: 'Otro',
};

export const aOpciones = <T extends string>(etiquetas: Record<T, string>) =>
  (Object.entries(etiquetas) as [T, string][]).map(([valor, etiqueta]) => ({
    valor,
    etiqueta,
  }));
