import { sumarMontos } from '../../../common/utils/dinero';
import type { PeriodoDeCosto } from '../../inventario-catalogo/precios/precios.service';
import type {
  CategoriaRentable,
  PresentacionRentable,
  ProductoRentable,
  Rentabilidad,
} from './dto/respuesta-reporte-rentabilidad.dto';

export const LEYENDA_TORTAS =
  'El costo suma los insumos usados, la mano de obra y el monto fijo de la cubierta.';
export const LEYENDA_TORTAS_PARCIAL =
  'Costo parcial: hay tortas sin insumos registrados.';

/** Un renglón vendido de un producto del catálogo, con lo que se cobró por él. */
export interface RenglonRentable {
  momento: Date;
  modalidadId: string;
  presentacion: string;
  productoId: string;
  producto: string;
  categoriaId: string;
  categoria: string;
  cantidad: number;
  ingresos: number;
}

/** Una torta personalizada entregada: lo cobrado por la torta y su estimación de costo. */
export interface TortaVendida {
  ingresos: number;
  /** Nulo si el pedido no tiene estimación. */
  costo: number | null;
  /** No se registró qué insumos consumió: su costo queda incompleto. */
  sinInsumos?: boolean;
}

/** Un renglón ya costeado: costo nulo si no había costo registrado a la fecha de la venta. */
interface RenglonCosteado {
  cantidad: number;
  ingresos: number;
  costo: number | null;
}

/** El costo que tenía la presentación en un momento, según su historial. */
export function costoEnElMomento(
  historial: PeriodoDeCosto[] | undefined,
  momento: Date,
): number | null {
  const tramo = (historial ?? []).find(
    (t) =>
      t.fechaDesde.getTime() <= momento.getTime() &&
      (t.fechaHasta === null || momento.getTime() < t.fechaHasta.getTime()),
  );
  return tramo?.costoTotal ?? null;
}

/** Si el costo de la presentación tuvo más de un valor durante el período. */
export function costoCambioEnElPeriodo(
  historial: PeriodoDeCosto[] | undefined,
  inicio: Date,
  fin: Date,
): boolean {
  const costos = (historial ?? [])
    .filter(
      (t) =>
        t.costoTotal !== null &&
        t.fechaDesde.getTime() <= fin.getTime() &&
        (t.fechaHasta === null || t.fechaHasta.getTime() > inicio.getTime()),
    )
    .map((t) => t.costoTotal);
  return new Set(costos).size > 1;
}

/** Cierra una rentabilidad a partir de sus sumas: la ganancia y el margen salen de lo que tiene costo. */
function cerrar(datos: {
  unidades: number;
  ingresos: number;
  ingresosConCosto: number;
  costo: number | null;
  costoCambio: boolean;
}): Rentabilidad {
  const { ingresos, ingresosConCosto, costo } = datos;
  const ganancia =
    costo === null ? null : sumarMontos([ingresosConCosto, -costo]);
  return {
    unidades: datos.unidades,
    ingresos,
    ingresosSinCosto: sumarMontos([ingresos, -ingresosConCosto]),
    costo,
    ganancia,
    margen:
      ganancia === null || ingresosConCosto === 0
        ? null
        : Math.round((ganancia / ingresosConCosto) * 1000) / 10,
    costoCambio: datos.costoCambio,
  };
}

/** Suma un conjunto de renglones costeados. */
export function sumarRentabilidad(
  renglones: RenglonCosteado[],
  costoCambio = false,
): Rentabilidad {
  const conCosto = renglones.filter((r) => r.costo !== null);
  return cerrar({
    unidades: renglones.reduce((total, r) => total + r.cantidad, 0),
    ingresos: sumarMontos(renglones.map((r) => r.ingresos)),
    ingresosConCosto: sumarMontos(conCosto.map((r) => r.ingresos)),
    costo:
      conCosto.length === 0 ? null : sumarMontos(conCosto.map((r) => r.costo!)),
    costoCambio,
  });
}

/** Junta grupos ya sumados (por ejemplo, las presentaciones de un producto). */
function juntar(grupos: Rentabilidad[]): Rentabilidad {
  const conCosto = grupos.filter((g) => g.costo !== null);
  return cerrar({
    unidades: grupos.reduce((total, g) => total + g.unidades, 0),
    ingresos: sumarMontos(grupos.map((g) => g.ingresos)),
    ingresosConCosto: sumarMontos(
      grupos.map((g) => sumarMontos([g.ingresos, -g.ingresosSinCosto])),
    ),
    costo:
      conCosto.length === 0 ? null : sumarMontos(conCosto.map((g) => g.costo!)),
    costoCambio: grupos.some((g) => g.costoCambio),
  });
}

/** De mayor a menor margen; lo que no tiene margen, al final (por ingresos). */
export function porMargen<T extends Rentabilidad & { nombre: string }>(
  a: T,
  b: T,
): number {
  if (a.margen === null && b.margen === null) return b.ingresos - a.ingresos;
  if (a.margen === null) return 1;
  if (b.margen === null) return -1;
  return b.margen - a.margen || a.nombre.localeCompare(b.nombre, 'es');
}

/**
 * Arma las tablas por producto (con sus presentaciones) y por categoría, y el total de ambas.
 * Cada renglón se costea con el costo que tenía su presentación en la fecha de la venta.
 */
export function calcularRentabilidad(
  renglones: RenglonRentable[],
  historial: Map<string, PeriodoDeCosto[]>,
  inicio: Date,
  fin: Date,
): {
  productos: ProductoRentable[];
  categorias: CategoriaRentable[];
  total: Rentabilidad;
} {
  const porPresentacion = new Map<string, RenglonRentable[]>();
  for (const r of renglones) {
    porPresentacion.set(r.modalidadId, [
      ...(porPresentacion.get(r.modalidadId) ?? []),
      r,
    ]);
  }

  const productos = new Map<string, ProductoRentable>();
  for (const [modalidadId, vendidos] of porPresentacion) {
    const muestra = vendidos[0];
    const tramos = historial.get(modalidadId);
    const presentacion: PresentacionRentable = {
      modalidadId,
      nombre: muestra.presentacion,
      ...sumarRentabilidad(
        vendidos.map((r) => {
          const unitario = costoEnElMomento(tramos, r.momento);
          return {
            cantidad: r.cantidad,
            ingresos: r.ingresos,
            costo:
              unitario === null
                ? null
                : Math.round(unitario * r.cantidad * 100) / 100,
          };
        }),
        costoCambioEnElPeriodo(tramos, inicio, fin),
      ),
    };
    const producto = productos.get(muestra.productoId) ?? {
      productoId: muestra.productoId,
      nombre: muestra.producto,
      categoria: muestra.categoria,
      presentaciones: [],
      ...sumarRentabilidad([]),
    };
    producto.presentaciones.push(presentacion);
    productos.set(muestra.productoId, producto);
  }

  const listaProductos = [...productos.values()].map((p) => ({
    ...p,
    ...juntar(p.presentaciones),
    presentaciones: [...p.presentaciones].sort(porMargen),
  }));

  const categoriaDe = new Map(
    renglones.map((r) => [r.productoId, [r.categoriaId, r.categoria]]),
  );
  const porCategoria = new Map<string, ProductoRentable[]>();
  for (const p of listaProductos) {
    const [categoriaId] = categoriaDe.get(p.productoId)!;
    porCategoria.set(categoriaId, [
      ...(porCategoria.get(categoriaId) ?? []),
      p,
    ]);
  }
  const categorias: CategoriaRentable[] = [...porCategoria.entries()].map(
    ([categoriaId, delGrupo]) => ({
      categoriaId,
      nombre: categoriaDe.get(delGrupo[0].productoId)![1],
      productos: delGrupo.length,
      ...juntar(delGrupo),
    }),
  );

  return {
    productos: listaProductos.sort(porMargen),
    categorias: categorias.sort(porMargen),
    total: juntar(listaProductos),
  };
}

/** La línea de tortas personalizadas: todas juntas, con su estimación como costo. */
export function rentabilidadDeTortas(tortas: TortaVendida[]): Rentabilidad {
  return sumarRentabilidad(
    tortas.map((t) => ({ cantidad: 1, ingresos: t.ingresos, costo: t.costo })),
  );
}

/** El resumen del período: los productos y las tortas juntos. */
export function resumenDelPeriodo(
  productos: Rentabilidad,
  tortas: Rentabilidad | null,
): Rentabilidad {
  return juntar(tortas ? [productos, tortas] : [productos]);
}
