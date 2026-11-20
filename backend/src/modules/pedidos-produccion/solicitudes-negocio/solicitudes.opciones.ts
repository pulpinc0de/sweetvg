import { FormaTorta } from '../pedidos/entities/piso-torta.entity';
import {
  plazoCancelacionHorasDe,
  textoDePlazo,
  type PlazosDeCancelacion,
} from '../pedidos/pedidos.calculos';
import {
  Cubierta,
  TipoPedido,
} from './entities/solicitud-pedido-online.entity';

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

export const aOpciones = <T extends string>(etiquetas: Record<T, string>) =>
  (Object.entries(etiquetas) as [T, string][]).map(([valor, etiqueta]) => ({
    valor,
    etiqueta,
  }));

export interface TextosDeSolicitud {
  /** Cómo se paga: la seña ahora, por billetera virtual, y el resto al retirar. */
  avisoSena: string;
  /** Que la seña no se devuelve. */
  avisoNoReintegro: string;
  /** Hasta cuándo se puede cancelar, según el tipo de pedido. */
  plazoCancelacion: Record<TipoPedido, string>;
  /** Términos y condiciones que se aceptan para comprar una mesa dulce sin torta. */
  terminosMesaDulce: string[];
}

/** Los avisos y términos que ve el cliente, con los plazos y porcentajes vigentes. */
export function armarTextos(
  porcentajeSena: number,
  plazos: PlazosDeCancelacion,
): TextosDeSolicitud {
  const cancelacion = (tipo: TipoPedido) =>
    `Podés cancelar dentro de ${textoDePlazo(plazoCancelacionHorasDe(tipo, plazos))} desde que pagás la seña, mientras el pedido no haya entrado en producción.`;
  return {
    avisoSena: `Para confirmar tu pedido pagás ahora una seña del ${porcentajeSena}% con billetera virtual. El resto lo abonás al retirar.`,
    avisoNoReintegro:
      'La seña no se devuelve en ningún caso, ni siquiera si cancelás el pedido.',
    plazoCancelacion: {
      [TipoPedido.Torta]: cancelacion(TipoPedido.Torta),
      [TipoPedido.MesaDulce]: cancelacion(TipoPedido.MesaDulce),
      [TipoPedido.TortaConMesaDulce]: cancelacion(TipoPedido.TortaConMesaDulce),
    },
    terminosMesaDulce: [
      `Abonás el ${porcentajeSena}% como seña para reservar tu fecha.`,
      cancelacion(TipoPedido.MesaDulce),
      'La seña NO se reintegra en ningún caso, ni siquiera si cancelás dentro del plazo.',
      'Una vez que tu pedido entre en producción no puede cancelarse bajo ningún concepto.',
    ],
  };
}
