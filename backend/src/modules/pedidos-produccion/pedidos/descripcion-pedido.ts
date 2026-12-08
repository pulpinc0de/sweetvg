import { OPCION_OTRA } from '../../reportes-automatizaciones/configuracion/entities/opcion-torta.entity';
import { ETIQUETAS_CUBIERTA } from '../solicitudes-negocio/solicitudes.opciones';
import type { Pedido } from './entities/pedido.entity';
import type { PisoTorta } from './entities/piso-torta.entity';

/** Un peso en kilos como lo lee una persona: `2,5 kg`. */
const kilos = (peso: number) =>
  `${String(Math.round(peso * 100) / 100).replace('.', ',')} kg`;

/** El nombre de un sabor o relleno; en los pedidos anteriores con "Otro", lo que escribió el cliente. */
const nombreDeOpcion = (nombre: string, personalizado: string | null) =>
  (nombre === OPCION_OTRA && personalizado
    ? personalizado
    : nombre
  ).toLocaleLowerCase('es');

const saborYRelleno = (piso: PisoTorta) =>
  `${nombreDeOpcion(piso.sabor, piso.saborPersonalizado)} con ${nombreDeOpcion(piso.relleno, piso.rellenoPersonalizado)}`;

/**
 * Qué se pidió, en una línea para el cliente: la torta (cubierta, peso, sabor y relleno de cada
 * piso) y la mesa dulce. Por ejemplo "Torta de crema, 2,5 kg, vainilla con frutos rojos · sin
 * mesa dulce". Necesita los pisos y los detalles con su producto.
 */
export function describirPedido(
  pedido: Pick<Pedido, 'cubierta' | 'pisos' | 'detalles'>,
): string {
  const partes: string[] = [];
  const pisos = [...pedido.pisos].sort((a, b) => a.numeroPiso - b.numeroPiso);
  if (pisos.length > 0) {
    const cubierta = pedido.cubierta
      ? ` de ${ETIQUETAS_CUBIERTA[pedido.cubierta].toLocaleLowerCase('es')}`
      : '';
    const peso = pisos.reduce((total, piso) => total + piso.pesoKg, 0);
    partes.push(
      pisos.length === 1
        ? `Torta${cubierta}, ${kilos(peso)}, ${saborYRelleno(pisos[0])}`
        : `Torta${cubierta} de ${pisos.length} pisos, ${kilos(peso)}: ` +
            pisos
              .map(
                (piso) =>
                  `piso ${piso.numeroPiso} ${saborYRelleno(piso)} (${kilos(piso.pesoKg)})`,
              )
              .join(', '),
    );
  }
  const mesaDulce = pedido.detalles.map(
    (d) => `${d.cantidad} × ${d.producto.nombre}`,
  );
  if (mesaDulce.length > 0) {
    partes.push(
      `${pisos.length > 0 ? 'mesa dulce' : 'Mesa dulce'}: ${mesaDulce.join(', ')}`,
    );
  } else if (pisos.length > 0) {
    partes.push('sin mesa dulce');
  }
  return partes.join(' · ');
}
