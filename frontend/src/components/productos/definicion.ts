import { leerCantidad } from "@/components/insumos/cantidades";
import type { DefinicionProducto, InsumoDeEscala, ProductoFicha, TipoProducto } from "@/types/productos";

/** Valores del formulario: los números se escriben como texto (con coma o punto). */
export interface ValoresInsumo {
  insumoId: string;
  cantidad: string;
  unidadMedidaId: string;
}

export interface ValoresEscala {
  unidadesRinde: string;
  tiempoElaboracionHoras: string;
  insumos: ValoresInsumo[];
}

export interface ValoresProducto {
  nombre: string;
  descripcion: string;
  categoriaId: string;
  tipoProducto: TipoProducto;
  vendeEnVidriera: boolean;
  vendeEnMesaDulce: boolean;
  unidadBase: string;
  escalaMaximaMesaDulce: string;
  porcentajeGastosIndirectos: string;
  porcentajeMargen: string;
  presentaciones: { id?: string; nombre: string; unidadesBase: string; precioVenta: string }[];
  descripcionElaboracion: string;
  escalas: ValoresEscala[];
  /** Posición (como texto) de la escala de referencia. */
  referencia: string;
  componentes: { productoId: string; cantidad: string }[];
  insumosAdicionales: ValoresInsumo[];
}

const texto = (valor: number | null | undefined) =>
  valor === null || valor === undefined ? "" : String(valor).replace(".", ",");

export const insumoVacio = (): ValoresInsumo => ({ insumoId: "", cantidad: "", unidadMedidaId: "" });

export function valoresIniciales(ficha?: ProductoFicha, escalaMaxima = 60): ValoresProducto {
  if (!ficha) {
    return {
      nombre: "",
      descripcion: "",
      categoriaId: "",
      tipoProducto: "Elaborado",
      vendeEnVidriera: true,
      vendeEnMesaDulce: false,
      unidadBase: "",
      escalaMaximaMesaDulce: String(escalaMaxima),
      porcentajeGastosIndirectos: "0",
      porcentajeMargen: "50",
      presentaciones: [{ nombre: "", unidadesBase: "1", precioVenta: "" }],
      descripcionElaboracion: "",
      escalas: [{ unidadesRinde: "", tiempoElaboracionHoras: "", insumos: [insumoVacio()] }],
      referencia: "0",
      componentes: [],
      insumosAdicionales: [],
    };
  }
  const aValores = (lineas: ProductoFicha["insumosAdicionales"]): ValoresInsumo[] =>
    lineas.map((l) => ({ insumoId: l.insumo.id, cantidad: texto(l.cantidad), unidadMedidaId: l.unidad.id }));
  return {
    nombre: ficha.nombre,
    descripcion: ficha.descripcion ?? "",
    categoriaId: ficha.categoria.id,
    tipoProducto: ficha.tipoProducto,
    vendeEnVidriera: ficha.vendeEnVidriera,
    vendeEnMesaDulce: ficha.vendeEnMesaDulce,
    unidadBase: ficha.unidadBase,
    escalaMaximaMesaDulce: String(ficha.escalaMaximaMesaDulce),
    porcentajeGastosIndirectos: texto(ficha.porcentajeGastosIndirectos),
    porcentajeMargen: texto(ficha.porcentajeMargen),
    presentaciones: ficha.costos.presentaciones.map((p) => ({
      id: p.id ?? undefined,
      nombre: p.nombre,
      unidadesBase: String(p.unidadesBase),
      precioVenta: texto(p.precioVenta),
    })),
    descripcionElaboracion: ficha.descripcionElaboracion ?? "",
    escalas:
      ficha.escalas.length > 0
        ? ficha.escalas.map((e) => ({
            unidadesRinde: String(e.unidadesRinde),
            tiempoElaboracionHoras: texto(e.tiempoElaboracionHoras),
            insumos: aValores(e.insumos),
          }))
        : [{ unidadesRinde: "", tiempoElaboracionHoras: "", insumos: [insumoVacio()] }],
    referencia: String(
      Math.max(
        0,
        ficha.escalas.findIndex((e) => e.esReferencia),
      ),
    ),
    componentes: ficha.componentes.map((c) => ({ productoId: c.producto.id, cantidad: String(c.cantidad) })),
    insumosAdicionales: aValores(ficha.insumosAdicionales),
  };
}

/** Solo para el cálculo en vivo, que no mira la categoría. */
const CATEGORIA_PROVISORIA = "00000000-0000-4000-8000-000000000000";

const entero = (valor: string) => {
  const limpio = valor.trim();
  return /^\d+$/.test(limpio) ? Number(limpio) : Number.NaN;
};

const numero = (valor: string) => leerCantidad(valor) ?? Number.NaN;

/**
 * Arma lo que se envía al servidor. En el cálculo en vivo (`completo` falso) se dejan afuera las
 * líneas a medio cargar, para poder mostrar costos parciales; al guardar se envía todo y el
 * servidor indica qué falta.
 */
export function aDefinicion(valores: ValoresProducto, completo: boolean): DefinicionProducto {
  const lineas = (insumos: ValoresInsumo[]): InsumoDeEscala[] =>
    insumos
      .map((i) => ({ insumoId: i.insumoId, cantidad: numero(i.cantidad), unidadMedidaId: i.unidadMedidaId }))
      .filter(
        (i) => completo || (i.insumoId && i.unidadMedidaId && Number.isFinite(i.cantidad) && i.cantidad > 0),
      );
  const esElaborado = valores.tipoProducto === "Elaborado";
  const descripcion = valores.descripcion.trim();
  // El cálculo en vivo no guarda nada: si todavía faltan el nombre, la categoría o la unidad
  // base, se completan con un valor provisorio para poder mostrar los costos mientras tanto.
  const provisorio = (valor: string, reemplazo: string) => (completo || valor.trim() ? valor : reemplazo);
  return {
    nombre: provisorio(valores.nombre, "Producto nuevo"),
    ...(descripcion ? { descripcion } : {}),
    categoriaId: provisorio(valores.categoriaId, CATEGORIA_PROVISORIA),
    tipoProducto: valores.tipoProducto,
    vendeEnVidriera: valores.vendeEnVidriera,
    vendeEnMesaDulce: valores.vendeEnMesaDulce,
    unidadBase: provisorio(valores.unidadBase, "unidad"),
    ...(valores.vendeEnMesaDulce ? { escalaMaximaMesaDulce: entero(valores.escalaMaximaMesaDulce) } : {}),
    porcentajeGastosIndirectos: numero(valores.porcentajeGastosIndirectos),
    porcentajeMargen: numero(valores.porcentajeMargen),
    presentaciones: valores.presentaciones.map((p) => {
      const precio = leerCantidad(p.precioVenta);
      return {
        ...(p.id ? { id: p.id } : {}),
        nombre: provisorio(p.nombre, "Presentación"),
        unidadesBase: entero(p.unidadesBase),
        ...(precio === undefined ? {} : { precioVenta: precio }),
      };
    }),
    ...(esElaborado
      ? {
          descripcionElaboracion: valores.descripcionElaboracion,
          escalas: valores.escalas.map((e, i) => ({
            unidadesRinde: entero(e.unidadesRinde),
            tiempoElaboracionHoras: numero(e.tiempoElaboracionHoras),
            esReferencia: String(i) === valores.referencia,
            insumos: lineas(e.insumos),
          })),
        }
      : {
          componentes: valores.componentes
            .map((c) => ({ productoId: c.productoId, cantidad: entero(c.cantidad) }))
            .filter((c) => completo || (c.productoId && c.cantidad > 0)),
          insumosAdicionales: lineas(valores.insumosAdicionales),
        }),
  };
}

/** Si alcanza para pedir un cálculo en vivo (sin datos a medias que el servidor rechazaría). */
export function sePuedeCalcular(definicion: DefinicionProducto): boolean {
  const porcentajes =
    Number.isFinite(definicion.porcentajeGastosIndirectos) && Number.isFinite(definicion.porcentajeMargen);
  const presentaciones = definicion.presentaciones.every(
    (p) => Number.isInteger(p.unidadesBase) && p.unidadesBase > 0,
  );
  if (!porcentajes || !presentaciones || definicion.presentaciones.length === 0) return false;
  if (definicion.tipoProducto === "Elaborado") {
    const referencia = definicion.escalas?.find((e) => e.esReferencia);
    return (
      referencia !== undefined &&
      Number.isInteger(referencia.unidadesRinde) &&
      referencia.unidadesRinde > 0 &&
      Number.isFinite(referencia.tiempoElaboracionHoras) &&
      referencia.tiempoElaboracionHoras > 0 &&
      (definicion.escalas ?? []).every(
        (e) =>
          Number.isInteger(e.unidadesRinde) &&
          e.unidadesRinde > 0 &&
          Number.isFinite(e.tiempoElaboracionHoras) &&
          e.tiempoElaboracionHoras > 0,
      )
    );
  }
  return (definicion.componentes ?? []).length > 0;
}
