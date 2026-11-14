import {
  diaDeLaSemana,
  instanteLocal,
  sumarDias,
} from '../../../../common/utils/fechas';
import { TipoMensajeCampana } from './entities/cliente-campana.entity';

export const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Lo que reemplaza a {categoria_favorita} cuando el cliente no tiene compras con categoría (E4). */
export const CATEGORIA_POR_DEFECTO = 'nuestros productos';

export const VARIABLES_INACTIVOS = ['nombre_cliente', 'categoria_favorita'];
export const VARIABLES_SIN_COMPRAS = ['nombre_cliente'];

export const ASUNTOS: Record<TipoMensajeCampana, (nombre: string) => string> = {
  [TipoMensajeCampana.Inactivo]: (nombre) => `¡Te extrañamos, ${nombre}!`,
  [TipoMensajeCampana.SinCompras]: (nombre) =>
    `${nombre}, tu primera compra en SweetVG te espera`,
};

/** Lo que hace falta saber de un cliente para decidir si se le escribe. */
export interface ClienteParaCampana {
  id: string;
  /** `AAAA-MM-DD`. */
  fechaRegistro: string;
  /** `AAAA-MM-DD`; nula si nunca compró. */
  fechaUltimaCompra: string | null;
}

/** Días enteros entre dos fechas `AAAA-MM-DD`. */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round(
    (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) /
      MS_POR_DIA,
  );
}

/**
 * A quién se le escribe hoy y con qué mensaje. Los que compraron alguna vez: si su última compra
 * fue hace `umbral` días o más (mensaje para inactivos). Los que nunca compraron: si se
 * registraron hace `umbral` días o más (mensaje de primera compra). A quien ya se le escribió en
 * los últimos `umbral` días no se le vuelve a escribir.
 */
export function elegirDestinatarios<T extends ClienteParaCampana>(
  clientes: T[],
  hoy: string,
  umbral: number,
  ultimoContacto: Map<string, Date>,
  ahora: Date,
): { cliente: T; tipo: TipoMensajeCampana }[] {
  return clientes.flatMap((cliente) => {
    const referencia = cliente.fechaUltimaCompra ?? cliente.fechaRegistro;
    if (diasEntre(referencia, hoy) < umbral) return [];
    const contacto = ultimoContacto.get(cliente.id);
    if (
      contacto &&
      ahora.getTime() - contacto.getTime() < umbral * MS_POR_DIA
    ) {
      return [];
    }
    return [
      {
        cliente,
        tipo: cliente.fechaUltimaCompra
          ? TipoMensajeCampana.Inactivo
          : TipoMensajeCampana.SinCompras,
      },
    ];
  });
}

/** La categoría con más unidades compradas de cada cliente (a igualdad, la primera por nombre). */
export function categoriasFavoritas(
  filas: { clienteId: string; categoria: string; unidades: number }[],
): Map<string, string> {
  const totales = new Map<string, Map<string, number>>();
  for (const fila of filas) {
    const delCliente = totales.get(fila.clienteId) ?? new Map<string, number>();
    delCliente.set(
      fila.categoria,
      (delCliente.get(fila.categoria) ?? 0) + fila.unidades,
    );
    totales.set(fila.clienteId, delCliente);
  }
  const favoritas = new Map<string, string>();
  for (const [clienteId, categorias] of totales) {
    const [favorita] = [...categorias.entries()].sort(
      ([a, unidadesA], [b, unidadesB]) =>
        unidadesB - unidadesA || a.localeCompare(b, 'es'),
    );
    favoritas.set(clienteId, favorita[0].toLowerCase());
  }
  return favoritas;
}

/** Las variables de una plantilla que no están permitidas, por ejemplo `{codigo}`. */
export function variablesDesconocidas(
  plantilla: string,
  permitidas: string[],
): string[] {
  const usadas = [...plantilla.matchAll(/\{([^{}\s]+)\}/g)].map((m) => m[1]);
  return [...new Set(usadas.filter((v) => !permitidas.includes(v)))];
}

const escaparHtml = (texto: string): string =>
  texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Arma el correo a partir de la plantilla que escribió el negocio: reemplaza las variables, separa
 * los párrafos por las líneas en blanco y agrega al final el enlace a la tienda.
 */
export function armarCorreo(datos: {
  plantilla: string;
  tipo: TipoMensajeCampana;
  nombre: string;
  categoriaFavorita: string | null;
  urlTienda: string;
}): { asunto: string; texto: string; html: string } {
  const cuerpo = datos.plantilla
    .replace(/\{nombre_cliente\}/g, datos.nombre)
    .replace(
      /\{categoria_favorita\}/g,
      datos.categoriaFavorita ?? CATEGORIA_POR_DEFECTO,
    )
    .trim();
  const parrafos = cuerpo
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const enlace =
    datos.tipo === TipoMensajeCampana.SinCompras
      ? 'Conocé la tienda'
      : 'Mirá lo que hay hoy en la vidriera';
  return {
    asunto: ASUNTOS[datos.tipo](datos.nombre),
    texto: `${cuerpo}\n\n${enlace}: ${datos.urlTienda}`,
    html:
      parrafos
        .map((p) => `<p>${escaparHtml(p).replace(/\n/g, '<br />')}</p>`)
        .join('') +
      `<p><a href="${escaparHtml(datos.urlTienda)}" style="color: #8a3b1e; font-weight: bold">` +
      `${enlace}</a></p>`,
  };
}

/** Si a esta hora le toca correr a la campaña programada (y todavía no corrió en este turno). */
export function leTocaCorrer(
  ahora: Date,
  hoy: string,
  dia: number,
  hora: string,
  ultimaEjecucion: Date | null,
): boolean {
  if (diaDeLaSemana(hoy) !== dia) return false;
  const turno = instanteLocal(hoy, hora.slice(0, 5));
  return ahora >= turno && (!ultimaEjecucion || ultimaEjecucion < turno);
}

/**
 * La próxima vez que corre la campaña programada: el día y la hora configurados (hora de
 * Argentina). Si ya le toca y todavía no corrió, es ahora mismo.
 */
export function proximaEjecucion(
  ahora: Date,
  hoy: string,
  dia: number,
  hora: string,
  ultimaEjecucion: Date | null,
): Date {
  if (leTocaCorrer(ahora, hoy, dia, hora, ultimaEjecucion)) return ahora;
  for (let i = 0; i <= 7; i++) {
    const fecha = sumarDias(hoy, i);
    if (diaDeLaSemana(fecha) !== dia) continue;
    const momento = instanteLocal(fecha, hora.slice(0, 5));
    if (momento > ahora) return momento;
  }
  return instanteLocal(sumarDias(hoy, 7), hora.slice(0, 5));
}
