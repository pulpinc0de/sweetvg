import { randomInt } from 'node:crypto';
import {
  diaDeLaSemana,
  fechaLocalISO,
  formatearFecha,
  instanteLocal,
  sumarDias,
} from '../../../../common/utils/fechas';
import { LARGO_CODIGO_CUPON } from './entities/cliente-campana.entity';
import {
  type ReglaCupon,
  SegmentoCampana,
} from './entities/regla-cupon.entity';

/** Qué mensaje recibe el cliente: hay una plantilla para cada uno. Sale de su grupo; no se guarda. */
export const TipoMensajeCampana = {
  /** Se registró y nunca compró: invitación a la primera compra. */
  SinCompras: 'SinCompras',
  /** Hace tiempo que no compra: invitación a volver. */
  Inactivo: 'Inactivo',
} as const;
export type TipoMensajeCampana =
  (typeof TipoMensajeCampana)[keyof typeof TipoMensajeCampana];

export function tipoMensajeDe(segmento: SegmentoCampana): TipoMensajeCampana {
  return segmento === SegmentoCampana.SinCompras
    ? TipoMensajeCampana.SinCompras
    : TipoMensajeCampana.Inactivo;
}

export const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Lo que reemplaza a {categoria_favorita} cuando el cliente no tiene compras con categoría (E4). */
export const CATEGORIA_POR_DEFECTO = 'nuestros productos';

/** Las variables del cupón, que acepta cualquiera de los dos mensajes. */
const VARIABLES_CUPON = [
  'codigo_cupon',
  'porcentaje_cupon',
  'categoria_cupon',
  'fecha_vencimiento_codigo',
];
export const VARIABLES_INACTIVOS = [
  'nombre_cliente',
  'categoria_favorita',
  'productos_favoritos',
  ...VARIABLES_CUPON,
];
export const VARIABLES_SIN_COMPRAS = ['nombre_cliente', ...VARIABLES_CUPON];

/** Lo que reemplaza a {categoria_cupon} cuando el cupón vale para toda la vidriera. */
export const CUPON_TODA_LA_VIDRIERA = 'toda la vidriera';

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
 * A quién se le escribe hoy y a qué grupo pertenece. Los que compraron alguna vez: si su última
 * compra fue hace `umbral` días o más; son frecuentes si compraron `comprasFrecuente` veces o más, y
 * ocasionales si no. Los que nunca compraron: si se registraron hace `umbral` días o más. A quien ya
 * se le escribió en los últimos `umbral` días no se le vuelve a escribir.
 */
export function elegirDestinatarios<T extends ClienteParaCampana>(
  clientes: T[],
  hoy: string,
  umbral: number,
  ultimoContacto: Map<string, Date>,
  ahora: Date,
  compras: Map<string, number>,
  comprasFrecuente: number,
): { cliente: T; segmento: SegmentoCampana }[] {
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
    let segmento: SegmentoCampana = SegmentoCampana.SinCompras;
    if (cliente.fechaUltimaCompra) {
      segmento =
        (compras.get(cliente.id) ?? 0) >= comprasFrecuente
          ? SegmentoCampana.Frecuente
          : SegmentoCampana.Ocasional;
    }
    return [{ cliente, segmento }];
  });
}

/** Una categoría de producto: la favorita de un cliente o aquella en la que vale su cupón. */
export interface CategoriaElegida {
  id: string;
  nombre: string;
}

/** La categoría con más unidades compradas de cada cliente (a igualdad, la primera por nombre). */
export function categoriasFavoritas(
  filas: {
    clienteId: string;
    categoriaId: string;
    categoria: string;
    unidades: number;
  }[],
): Map<string, CategoriaElegida> {
  const totales = new Map<
    string,
    Map<string, CategoriaElegida & { unidades: number }>
  >();
  for (const fila of filas) {
    const delCliente =
      totales.get(fila.clienteId) ??
      new Map<string, CategoriaElegida & { unidades: number }>();
    const actual = delCliente.get(fila.categoriaId) ?? {
      id: fila.categoriaId,
      nombre: fila.categoria,
      unidades: 0,
    };
    actual.unidades += fila.unidades;
    delCliente.set(fila.categoriaId, actual);
    totales.set(fila.clienteId, delCliente);
  }
  const favoritas = new Map<string, CategoriaElegida>();
  for (const [clienteId, categorias] of totales) {
    const [favorita] = [...categorias.values()].sort(
      (a, b) =>
        b.unidades - a.unidades || a.nombre.localeCompare(b.nombre, 'es'),
    );
    favoritas.set(clienteId, { id: favorita.id, nombre: favorita.nombre });
  }
  return favoritas;
}

/** Letras y números del código del cupón, sin los que se confunden al dictarlo (0/O, 1/I/L). */
const CARACTERES_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Un código de cupón al azar, por ejemplo `K7Q2MX9P`. */
export function generarCodigoCupon(
  aleatorio: (maximo: number) => number = randomInt,
): string {
  let codigo = '';
  for (let i = 0; i < LARGO_CODIGO_CUPON; i++) {
    codigo += CARACTERES_CODIGO[aleatorio(CARACTERES_CODIGO.length)];
  }
  return codigo;
}

/** Normaliza un código que escribió una persona: sin espacios ni guiones, en mayúsculas. */
export function normalizarCodigoCupon(codigo: string): string {
  return codigo.replace(/[\s-]/g, '').toUpperCase();
}

/**
 * Qué porcentaje le toca al próximo cliente del grupo: el principal o el de prueba, el que se haya
 * entregado menos veces hasta ahora (a igualdad, el principal). Así los dos se prueban parejo,
 * también entre una ejecución y otra.
 */
export function elegirPorcentaje(
  regla: Pick<ReglaCupon, 'porcentajePrincipal' | 'porcentajePrueba'>,
  entregados: Map<number, number>,
): number {
  const { porcentajePrincipal: principal, porcentajePrueba: prueba } = regla;
  if (principal === prueba) return principal;
  return (entregados.get(prueba) ?? 0) < (entregados.get(principal) ?? 0)
    ? prueba
    : principal;
}

/**
 * Hasta cuándo vale un cupón: hasta el final del día (hora de Argentina) en que termina el
 * seguimiento.
 */
export function vencimientoDelCupon(
  contacto: Date,
  diasSeguimiento: number,
): Date {
  const dia = sumarDias(fechaLocalISO(contacto), diasSeguimiento);
  return new Date(instanteLocal(dia, '23:59').getTime() + 59_999);
}

/** Lo que el correo dice del cupón. */
export interface CuponDelCorreo {
  codigo: string;
  porcentaje: number;
  /** La categoría en la que vale; nula = toda la vidriera. */
  categoria: string | null;
  vence: Date;
}

export const textoPorcentaje = (porcentaje: number) =>
  `${porcentaje.toLocaleString('es-AR', { maximumFractionDigits: 2 })}%`;

export const textoVencimiento = (vence: Date) =>
  formatearFecha(fechaLocalISO(vence));

export const textoCategoriaCupon = (categoria: string | null) =>
  categoria ? categoria.toLowerCase() : CUPON_TODA_LA_VIDRIERA;

/** El párrafo del cupón, que va en todos los correos aunque la plantilla no use sus variables. */
export function parrafoDelCupon(cupon: CuponDelCorreo): string {
  return (
    `Tu cupón: ${cupon.codigo}. Te da un ${textoPorcentaje(cupon.porcentaje)} de descuento en ` +
    `${textoCategoriaCupon(cupon.categoria)}, en una compra, hasta el ${textoVencimiento(cupon.vence)}. ` +
    'Usalo en la tienda online al pagar o decí el código en el local.'
  );
}

/** Las variables de una plantilla que no están permitidas, por ejemplo `{codigo}`. */
export function variablesDesconocidas(
  plantilla: string,
  permitidas: string[],
): string[] {
  const usadas = [...plantilla.matchAll(/\{([^{}\s]+)\}/g)].map((m) => m[1]);
  return [...new Set(usadas.filter((v) => !permitidas.includes(v)))];
}

/** Cuántos productos favoritos nombra el correo como máximo. */
export const MAXIMO_DE_PRODUCTOS_FAVORITOS = 3;

/** "Torta Oreo", "Torta Oreo y Rogel", "Torta Oreo, Rogel y Chocotorta". */
export function listaEnCastellano(nombres: string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? '';
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

/** Los productos que más compró cada cliente, del primero al último (las filas ya vienen de más a menos). */
export function productosPreferidos(
  filas: { clienteId: string; producto: string }[],
): Map<string, string[]> {
  const porCliente = new Map<string, string[]>();
  for (const { clienteId, producto } of filas) {
    const nombres = porCliente.get(clienteId) ?? [];
    if (nombres.length < MAXIMO_DE_PRODUCTOS_FAVORITOS) nombres.push(producto);
    porCliente.set(clienteId, nombres);
  }
  return porCliente;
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
  /** Los productos que más compró el cliente, del primero al último (se nombran hasta 3). */
  productosFavoritos?: string[];
  cupon: CuponDelCorreo;
  urlTienda: string;
}): { asunto: string; texto: string; html: string } {
  const plantilla = datos.plantilla
    .replace(/\{nombre_cliente\}/g, datos.nombre)
    .replace(
      /\{categoria_favorita\}/g,
      datos.categoriaFavorita?.toLowerCase() ?? CATEGORIA_POR_DEFECTO,
    )
    .replace(
      /\{productos_favoritos\}/g,
      listaEnCastellano(
        (datos.productosFavoritos ?? []).slice(
          0,
          MAXIMO_DE_PRODUCTOS_FAVORITOS,
        ),
      ) || CATEGORIA_POR_DEFECTO,
    )
    .replace(/\{codigo_cupon\}/g, datos.cupon.codigo)
    .replace(/\{porcentaje_cupon\}/g, textoPorcentaje(datos.cupon.porcentaje))
    .replace(/\{categoria_cupon\}/g, textoCategoriaCupon(datos.cupon.categoria))
    .replace(
      /\{fecha_vencimiento_codigo\}/g,
      textoVencimiento(datos.cupon.vence),
    )
    .trim();
  const cuerpo = `${plantilla}\n\n${parrafoDelCupon(datos.cupon)}`;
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

/** Cómo se muestra cada grupo de clientes. */
export const ETIQUETAS_SEGMENTO: Record<SegmentoCampana, string> = {
  [SegmentoCampana.SinCompras]: 'Nunca compró',
  [SegmentoCampana.Ocasional]: 'Ocasional',
  [SegmentoCampana.Frecuente]: 'Frecuente',
};

/** Los grupos en el orden en que se muestran. */
export const ORDEN_SEGMENTOS: SegmentoCampana[] = [
  SegmentoCampana.SinCompras,
  SegmentoCampana.Ocasional,
  SegmentoCampana.Frecuente,
];
