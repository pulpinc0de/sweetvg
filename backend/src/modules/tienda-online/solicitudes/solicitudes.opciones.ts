import {
  FormaTorta,
  RellenoTorta,
  SaborTorta,
  TamanoTorta,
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

export const ETIQUETAS_TAMANO: Record<TamanoTorta, string> = {
  [TamanoTorta.Pequeno]: 'Pequeño',
  [TamanoTorta.Mediano]: 'Mediano',
  [TamanoTorta.Grande]: 'Grande',
};

/** El peso de cada piso se elige de una lista: de 1 kg a 10 kg, de medio en medio. */
export const PESO_MINIMO_POR_PISO_KG = 1;
export const PESO_MAXIMO_POR_PISO_KG = 10;
export const PASO_DE_PESO_KG = 0.5;

export function pesosPorPiso(): number[] {
  const cantidad =
    (PESO_MAXIMO_POR_PISO_KG - PESO_MINIMO_POR_PISO_KG) / PASO_DE_PESO_KG + 1;
  return Array.from(
    { length: cantidad },
    (_, i) => PESO_MINIMO_POR_PISO_KG + i * PASO_DE_PESO_KG,
  );
}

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

/** El plazo de cancelación de cada tipo de pedido, contado desde que se acredita la seña. */
export const PLAZO_DE_CANCELACION: Record<TipoPedido, string> = {
  [TipoPedido.Torta]: '24 horas',
  [TipoPedido.MesaDulce]: '4 días',
  [TipoPedido.TortaConMesaDulce]: '7 días',
};

const enDias = (dias: number) => `${dias} ${dias === 1 ? 'día' : 'días'}`;

export interface TextosDeSolicitud {
  /** Aviso del resumen de una torta (sola o con mesa dulce). */
  avisoTorta: string;
  /** Aviso del resumen de una mesa dulce sin torta. */
  avisoMesaDulce: string;
  /** Términos y condiciones que se aceptan para enviar una mesa dulce sin torta. */
  terminosMesaDulce: string[];
}

/** Los avisos y términos que ve el cliente, con los plazos y porcentajes vigentes. */
export function armarTextos(
  plazoRespuestaDias: number,
  porcentajeSena: number,
): TextosDeSolicitud {
  const respuesta = `te responderá en aproximadamente ${enDias(plazoRespuestaDias)}. Si no recibís respuesta en ese tiempo, podrás reenviarla desde Mis Pedidos`;
  const noReintegra = 'La seña no se reintegra en caso de cancelación.';
  return {
    avisoTorta:
      `Este es un precio estimado. El negocio revisará tu solicitud, calculará el monto final ` +
      `(diseño, insumos especiales y mano de obra) y ${respuesta}. ` +
      `Recién entonces podrás abonar la seña del ${porcentajeSena}% para confirmar tu pedido. ${noReintegra}`,
    avisoMesaDulce:
      `El negocio revisará tu solicitud y ${respuesta}. ` +
      `Si la acepta, deberás abonar una seña del ${porcentajeSena}% para confirmarla. ${noReintegra}`,
    terminosMesaDulce: [
      `Abonás el ${porcentajeSena}% como seña para reservar tu fecha.`,
      `Podés cancelar dentro de los ${PLAZO_DE_CANCELACION[TipoPedido.MesaDulce]} desde que se acredita tu seña, siempre que el pedido no haya entrado en producción.`,
      'La seña NO se reintegra en ningún caso, ni siquiera si cancelás dentro del plazo.',
      'Una vez que tu pedido entre en producción no puede cancelarse bajo ningún concepto.',
    ],
  };
}
